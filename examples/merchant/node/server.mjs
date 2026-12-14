// Local tracking viewer — serves the web UI and signs API requests server-side.
//
//   cp .env.example .env        # then paste your credentials
//   node server.mjs
//   open http://localhost:4321
//
// The browser only ever talks to THIS server; the signing secret never leaves
// it. Follow the same pattern in your production integration: sign on your
// backend, never in client-side code.
//
// If .env is missing, the server still starts and the UI walks you through
// the setup.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TuPaqueteClient, ProblemDetailError } from "./tp-client.mjs";

const BASE_DIR = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(BASE_DIR, "public");
const PORT = Number(process.env.PORT ?? 4322);

// Tiny .env loader — real environment variables take precedence.
const envPath = join(BASE_DIR, ".env");
if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf8").split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
        const [name, ...rest] = trimmed.split("=");
        process.env[name.trim()] ??= rest.join("=").trim();
    }
}

const configured = Boolean(process.env.TP_KEY_ID && process.env.TP_SIGNING_SECRET);
const client = configured
    ? new TuPaqueteClient({
        keyId: process.env.TP_KEY_ID,
        signingSecret: process.env.TP_SIGNING_SECRET,
        baseUrl: process.env.TP_BASE_URL || undefined,
    })
    : null;

function sendJson(response, status, payload, extraHeaders = {}) {
    response.writeHead(status, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        ...extraHeaders,
    });
    response.end(JSON.stringify(payload));
}

/**
 * The demos this server implements — the UI shows one entry per name, and
 * lights "New customer" and "Add address" only when the server can forward
 * those POSTs.
 */
const DEMOS = ["track", "customers", "customers:create", "customers:addresses:create", "customers:addresses:update", "shipments:create", "shipments", "shipments:label", "branches"];

/** A success whose status is the API's own (201 created, 200 already there) rather than a fixed one. */
class Answer {
    constructor(status, payload) {
        this.status = status;
        this.payload = payload;
    }
}

/** The courier's printable label: an HTML document the browser prints, not JSON. */
class HtmlAnswer {
    constructor(html) {
        this.html = html;
    }
}

/** Sign and forward one upstream call; problem+json and transport errors pass through as JSON. */
async function proxy(response, call, okStatus = 200) {
    if (!client) {
        sendJson(response, 503, { code: "not_configured", detail: "Server credentials not configured — see .env.example" });
        return;
    }
    // The viewer shows how each upstream call was signed: the client reports it, and it
    // travels back in a header (the signature shortened — see tp-client.mjs).
    const signed = [];
    const api = client.withObserver((request) => signed.push(request));
    const trace = () => ({ "x-tp-example-request": Buffer.from(JSON.stringify(signed)).toString("base64") });
    try {
        const result = await call(api);
        if (result instanceof HtmlAnswer) {
            response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...trace() });
            response.end(result.html);
        } else if (result instanceof Answer) sendJson(response, result.status, result.payload, trace());
        else sendJson(response, okStatus, result, trace());
    } catch (error) {
        if (error instanceof ProblemDetailError) {
            sendJson(response, error.status || 502, error.problem, trace());
        } else {
            sendJson(response, 502, { detail: `Upstream request failed: ${error.message}` }, trace());
        }
    }
}

async function handleTrack(response, reference) {
    if (!reference) {
        sendJson(response, 400, { detail: "Missing ?ref= parameter" });
        return;
    }
    await proxy(response, (api) => api.track(reference));
}

/** The browser's filters pass through untouched; only the signature is added here. */
async function handleCustomers(response, params) {
    await proxy(response, (api) => api.listCustomers({
        q: params.get("q") ?? undefined,
        phone: params.get("phone") ?? undefined,
        sort: params.get("sort") ?? undefined,
        cursor: params.get("cursor") ?? undefined,
        limit: params.get("limit") ?? undefined,
        includeInactive: params.get("include_inactive_addresses") === "true",
    }));
}

/** The browser's JSON body, or null when it is not JSON — capped, this is a form of three fields. */
async function readJsonBody(request, limit = 10_000) {
    let raw = "";
    for await (const chunk of request) {
        raw += chunk;
        if (raw.length > limit) return null;
    }
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

/**
 * POST /v1/customers. Only the fields of the form travel upstream — never a
 * merchant or a tenant from the browser: the directory comes from the key.
 * The API answers 201, or 409 with `existing_id` when that name already
 * exists on that number; both reach the browser as they are.
 */
async function handleCreateCustomer(request, response) {
    const fields = await readJsonBody(request);
    if (!fields || typeof fields !== "object") {
        sendJson(response, 400, { detail: "Expected a JSON body with name and phone" });
        return;
    }
    await proxy(response, (api) => api.createCustomer({
        name: fields.name, phone: fields.phone, email: fields.email,
    }), 201);
}

/**
 * POST /v1/customers/{id}/addresses. The form's fields travel upstream and
 * nothing else — the record's directory is checked by the API against the
 * key. The API's own status reaches the browser: 201 for a new address, 200
 * when the record already had one at that point.
 */
async function handleAddAddress(request, response, customerId) {
    const fields = await readJsonBody(request);
    if (!fields || typeof fields !== "object" || !fields.location) {
        sendJson(response, 400, { detail: "Expected a JSON body with address_text and location { lat, lng }" });
        return;
    }
    await proxy(response, async (api) => {
        const { created, ...answer } = await api.addCustomerAddress(customerId, {
            addressText: fields.address_text,
            addressDetail: fields.address_detail,
            lat: fields.location.lat,
            lng: fields.location.lng,
            isDefault: fields.is_default,
        });
        return new Answer(created ? 201 : 200, answer);
    });
}

/**
 * PATCH /v1/customers/{id}/addresses/{addressId}. One change per request —
 * { is_default: true }, { active: false } or { active: true } — and the API's
 * own answer reaches the browser: 200 with the address, 409 when the change
 * is refused (switching off the default, making a switched-off address the
 * default), 404 when the address is not one of the record's.
 */
async function handleUpdateAddress(request, response, customerId, addressId) {
    const fields = await readJsonBody(request);
    const oneChange = fields && typeof fields === "object"
        && ((fields.is_default === true) !== (typeof fields.active === "boolean"));
    if (!oneChange) {
        sendJson(response, 400, { detail: "Expected a JSON body with exactly one change: is_default true, active false, or active true" });
        return;
    }
    await proxy(response, (api) => api.updateCustomerAddress(customerId, addressId, {
        isDefault: fields.is_default === true,
        active: fields.active,
    }));
}

/**
 * POST /v1/shipments. The wizard's body travels upstream as the browser built it — the
 * API decides the merchant and the branch from the key, never from this server. The
 * API's own status reaches the browser: 201 with the tracking number, or the refusal.
 */
async function handleCreateShipment(request, response) {
    const body = await readJsonBody(request, 20_000);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        sendJson(response, 400, { detail: "Expected a JSON body with the shipment" });
        return;
    }
    await proxy(response, async (api) => {
        const { created, ...answer } = await api.createShipment(body);
        return new Answer(created ? 201 : 200, answer);
    });
}

/** GET /v1/shipments — the browser's filters and cursor pass through; only the signature is added here. */
async function handleShipments(response, params) {
    await proxy(response, (api) => api.listShipments({
        status: params.get("status") ?? undefined,
        createdFrom: params.get("created_from") ?? undefined,
        createdTo: params.get("created_to") ?? undefined,
        q: params.get("q") ?? undefined,
        cursor: params.get("cursor") ?? undefined,
        limit: params.get("limit") ?? undefined,
    }));
}

/** GET /v1/shipments/{tracking_number}/label — the data (JSON) or the printable label (HTML). */
async function handleLabel(response, trackingNumber, format) {
    await proxy(response, async (api) => (format === "html"
        ? new HtmlAnswer(await api.getShipmentLabelHtml(trackingNumber))
        : api.getShipmentLabel(trackingNumber)));
}

createServer(async (request, response) => {
    const url = new URL(request.url, `http://localhost:${PORT}`);
    if (url.pathname === "/api/shipments" && request.method === "POST") {
        await handleCreateShipment(request, response);
        return;
    }
    if (url.pathname === "/api/shipments") {
        await handleShipments(response, url.searchParams);
        return;
    }
    const label = url.pathname.match(/^\/api\/shipments\/([^/]+)\/label$/);
    if (label) {
        await handleLabel(response, decodeURIComponent(label[1]), url.searchParams.get("format"));
        return;
    }
    if (url.pathname === "/api/branches") {
        await proxy(response, (api) => api.listBranches());
        return;
    }
    if (url.pathname === "/api/track") {
        await handleTrack(response, url.searchParams.get("ref"));
        return;
    }
    if (url.pathname === "/api/customers" && request.method === "POST") {
        await handleCreateCustomer(request, response);
        return;
    }
    if (url.pathname === "/api/customers") {
        await handleCustomers(response, url.searchParams);
        return;
    }
    const addresses = url.pathname.match(/^\/api\/customers\/([^/]+)\/addresses$/);
    if (addresses && request.method === "POST") {
        await handleAddAddress(request, response, decodeURIComponent(addresses[1]));
        return;
    }
    const address = url.pathname.match(/^\/api\/customers\/([^/]+)\/addresses\/([^/]+)$/);
    if (address && request.method === "PATCH") {
        await handleUpdateAddress(request, response, decodeURIComponent(address[1]), decodeURIComponent(address[2]));
        return;
    }
    const customer = url.pathname.match(/^\/api\/customers\/([^/]+)$/);
    if (customer) {
        const includeInactive = url.searchParams.get("include_inactive_addresses") === "true";
        await proxy(response, (api) => api.getCustomer(decodeURIComponent(customer[1]), { includeInactive }));
        return;
    }
    if (url.pathname === "/api/status") {
        // `merchant`: this merchant's name (TP_MERCHANT_NAME), for the viewer's title. Optional.
        sendJson(response, 200, { configured, demos: DEMOS, merchant: process.env.TP_MERCHANT_NAME || null });
        return;
    }
    response.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
    });
    response.end(await readFile(join(PUBLIC_DIR, "index.html")));
}).listen(PORT, () => {
    console.log(`Tracking viewer ready on http://localhost:${PORT}`);
    if (!configured) {
        console.warn("⚠ No credentials found: copy .env.example to .env, paste your key id and signing secret, and restart. The UI will walk you through it.");
    }
});
