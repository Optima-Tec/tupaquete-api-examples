// tupaquete.net API client — Node.js, zero dependencies (Node 20.6+).
//
// Every request is authenticated with an HMAC-SHA256 signature computed over:
//
//   METHOD \n PATH+QUERY \n TIMESTAMP_MS \n SHA256_HEX(BODY)
//
// and sent in three headers: x-tp-key-id, x-tp-timestamp, x-tp-signature.
// The server rejects timestamps outside a ±5 minute window (anti-replay),
// so make sure the client machine's clock is NTP-synced.
//
// Errors follow RFC 9457 (application/problem+json) and are surfaced as
// ProblemDetailError so callers can branch on `status` and `problem.type`.

import { createHash, createHmac } from "node:crypto";

/** Error thrown for any non-2xx response. Carries the RFC 9457 problem body. */
export class ProblemDetailError extends Error {
    constructor(problem) {
        super(`${problem.status} ${problem.title}: ${problem.detail ?? ""}`);
        this.name = "ProblemDetailError";
        this.status = problem.status;
        this.problem = problem;
    }
}

export class TuPaqueteClient {
    /**
     * @param {object} options
     * @param {string} options.keyId          API key id (from your admin panel → Integrations)
     * @param {string} options.signingSecret  Signing secret — shown ONCE at key creation
     * @param {string} [options.baseUrl]      API origin, defaults to production
     */
    constructor({ keyId, signingSecret, baseUrl = "https://api.tupaquete.net" }) {
        if (!keyId || !signingSecret) {
            throw new Error("keyId and signingSecret are required — see .env.example");
        }
        this.keyId = keyId;
        this.signingSecret = signingSecret;
        this.baseUrl = baseUrl.replace(/\/$/, "");
    }

    /**
     * The same client, reporting every request it signs to `observer` — the viewer's
     * server uses it to show the browser how each call was built. Your integration
     * does not need it.
     */
    withObserver(observer) {
        return Object.assign(Object.create(this), { observer });
    }

    /** Sign, send and parse the JSON answer. Retries once on 429 honoring Retry-After. */
    async request(method, pathAndQuery, options) {
        return (await this.send(method, pathAndQuery, options)).json();
    }

    /**
     * Sign and send a request; answers the Response of a 2xx — for the calls whose
     * status carries meaning (201 created vs 200 already there) — and throws
     * ProblemDetailError for anything else. Retries once on 429 honoring Retry-After.
     */
    async send(method, pathAndQuery, { body = "", retryOn429 = true } = {}) {
        const timestamp = Date.now().toString();
        const bodyHash = createHash("sha256").update(body).digest("hex");
        const signingString = `${method}\n${pathAndQuery}\n${timestamp}\n${bodyHash}`;
        const signature = createHmac("sha256", this.signingSecret)
            .update(signingString).digest("hex");

        // Tell an observer (the viewer's server) how the call was signed. The signature
        // goes out shortened: shown whole, it could replay this same call for 5 minutes.
        this.observer?.({
            method,
            url: `${this.baseUrl}${pathAndQuery}`,
            headers: { "x-tp-key-id": this.keyId, "x-tp-timestamp": timestamp, "x-tp-signature": `${signature.slice(0, 12)}…` },
            signing_string: signingString,
        });

        const response = await fetch(`${this.baseUrl}${pathAndQuery}`, {
            method,
            headers: {
                "x-tp-key-id": this.keyId,
                "x-tp-timestamp": timestamp,
                "x-tp-signature": signature,
                // Identify your integration: default library UAs are
                // rejected by the edge's bot protection.
                "user-agent": "tupaquete-example/1.0 (node)",
                ...(body ? { "content-type": "application/json" } : {}),
            },
            ...(body ? { body } : {}),
        });

        if (response.status === 429 && retryOn429) {
            const waitSeconds = Number(response.headers.get("retry-after") ?? "1");
            await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
            // Re-sign on retry: the timestamp must be fresh.
            return this.send(method, pathAndQuery, { body, retryOn429: false });
        }

        if (!response.ok) {
            const raw = await response.text();
            let problem;
            try {
                problem = JSON.parse(raw);
            } catch {
                // Non-JSON error (e.g. an edge/WAF block page): synthesize one.
                problem = { status: response.status, title: response.statusText, detail: raw.slice(0, 200) };
            }
            throw new ProblemDetailError(problem);
        }
        return response;
    }

    /**
     * Track a shipment by the reference you supplied when it was created.
     * Returns { data: TrackingResponse, meta } — see the live API reference.
     */
    track(externalRef) {
        return this.request("GET", `/v1/track/${encodeURIComponent(externalRef)}`);
    }

    /**
     * One page of your end customers with their active addresses.
     * `q` is a substring search on name or phone; `phone` an exact E.164 match
     * (every record on that number — identity is phone + name); `cursor` comes
     * from `meta.next_cursor` of the previous page. `includeInactive` adds the
     * addresses that were switched off (after the active ones, `active: false`).
     * Returns { data: Customer[], meta: { count, has_more, next_cursor } }.
     */
    listCustomers({ q, phone, sort, cursor, limit, includeInactive } = {}) {
        const query = new URLSearchParams();
        if (q) query.set("q", q);
        if (sort) query.set("sort", sort);
        if (phone) query.set("phone", phone);
        if (cursor) query.set("cursor", cursor);
        if (limit) query.set("limit", String(limit));
        if (includeInactive) query.set("include_inactive_addresses", "true");
        const qs = query.toString();
        // The query string is part of the signature: sign exactly what you send.
        return this.request("GET", `/v1/customers${qs ? `?${qs}` : ""}`);
    }

    /**
     * One customer with its active addresses; 404 problem+json outside your scope.
     * `includeInactive: true` lists the switched-off addresses too, after the active
     * ones — the ones an integrator can switch back on with `updateCustomerAddress`.
     */
    getCustomer(id, { includeInactive } = {}) {
        const qs = includeInactive ? "?include_inactive_addresses=true" : "";
        return this.request("GET", `/v1/customers/${encodeURIComponent(id)}${qs}`);
    }

    /**
     * Create an end customer (needs the customers:write scope). `phone` is
     * required, strict E.164. The directory comes from YOUR KEY, never from
     * the body: a merchant key creates in its own; a courier key creates a
     * walk-in, or passes `merchantId` to create on behalf of one of its
     * merchants. Same phone + same name as a live record answers 409 with
     * `existing_id` — reuse that record instead of creating another, which
     * also makes this call safe to retry. The JSON body is part of the
     * signature: sign exactly the bytes you send.
     */
    createCustomer({ name, phone, email, merchantId }) {
        const fields = { name, phone };
        if (email) fields.email = email;
        if (merchantId) fields.merchant_id = merchantId;
        return this.request("POST", "/v1/customers", { body: JSON.stringify(fields) });
    }

    /**
     * Add an address to one of your end customers (needs customers:write).
     * `lat`/`lng` are REQUIRED — the API does not geocode, so capture the point
     * on your side (a map pin, your own geocoder). One address per point: a
     * point the record already has answers 200 with the stored address (its
     * text is never rewritten) instead of a duplicate, which also makes this
     * call safe to retry; a new one answers 201. `isDefault: true` makes it the
     * record's default; the first address of a record is its default anyway.
     * Returns { created, data: CustomerAddress, meta } — `created` is the 201.
     */
    async addCustomerAddress(customerId, { addressText, addressDetail, lat, lng, isDefault }) {
        const fields = { address_text: addressText, location: { lat, lng } };
        if (addressDetail) fields.address_detail = addressDetail;
        if (isDefault) fields.is_default = true;
        const response = await this.send("POST", `/v1/customers/${encodeURIComponent(customerId)}/addresses`, {
            body: JSON.stringify(fields),
        });
        return { created: response.status === 201, ...(await response.json()) };
    }

    /**
     * Change one address of a customer (needs customers:write) — ONE change per
     * call, each a whole state, so the call is safe to repeat:
     *   { isDefault: true }  → make it the record's default (the previous one is cleared)
     *   { active: false }    → switch it off: it leaves the reads unless asked for and is
     *                          no longer offered for new shipments; nothing is deleted
     *   { active: true }     → switch it back on (it takes the default only if the record has none)
     * 409 problem+json when the address is the record's default and you switch it
     * off (make another one the default first), or when a switched-off address is
     * asked to be the default. 404 when the address is not one of the record's, or
     * was replaced by a correction. Returns { data: CustomerAddress, meta }.
     */
    updateCustomerAddress(customerId, addressId, { isDefault, active }) {
        const fields = isDefault ? { is_default: true } : { active: Boolean(active) };
        const path = `/v1/customers/${encodeURIComponent(customerId)}/addresses/${encodeURIComponent(addressId)}`;
        return this.request("PATCH", path, { body: JSON.stringify(fields) });
    }

    /**
     * The courier's branches (merchant keys only), active first then by name —
     * each { id, slug, name, timezone, active }. A shipment names the branch it
     * leaves from (or arrives at, for a pickup) by its slug or id.
     */
    listBranches() {
        return this.request("GET", "/v1/branches");
    }

    /**
     * Your shipments, newest first (shipments:read AND customers:read — each carries the
     * person's name and phone). A merchant key reads its merchant's, a courier key its
     * branch's, whoever created them. `status` is a comma list (assigned, in_transit,
     * at_branch, delivered, failed, return_pending, returned, cancelled); `createdFrom`
     * (inclusive) and `createdTo` (exclusive) are ISO instants WITH an offset; `q` is a
     * tracking number or your order_ref, exact. A cursor only works under its filters.
     * Returns { data: Shipment[], meta: { count, has_more, next_cursor } }.
     */
    listShipments({ status, createdFrom, createdTo, q, cursor, limit } = {}) {
        const query = new URLSearchParams();
        if (status) query.set("status", status);
        if (createdFrom) query.set("created_from", createdFrom);
        if (createdTo) query.set("created_to", createdTo);
        if (q) query.set("q", q);
        if (cursor) query.set("cursor", cursor);
        if (limit) query.set("limit", String(limit));
        const qs = query.toString();
        return this.request("GET", `/v1/shipments${qs ? `?${qs}` : ""}`);
    }

    /**
     * One shipment's label data, by tracking number: the shipment, the QR's content (the
     * URL the courier's scanner reads — send it to your printer's own QR command) and the
     * QR as SVG, the courier's name and the support phone. Everything to lay out your own
     * label. A shipment out of your key's reach is a 404, like one that does not exist.
     */
    getShipmentLabel(trackingNumber) {
        return this.request("GET", `/v1/shipments/${encodeURIComponent(trackingNumber)}/label`);
    }

    /**
     * The courier's printable label (80 mm thermal, Spanish), as an HTML document ready
     * for a browser's print dialog. One request per label: mind the 60-a-minute limit.
     */
    async getShipmentLabelHtml(trackingNumber) {
        const response = await this.send("GET", `/v1/shipments/${encodeURIComponent(trackingNumber)}/label?format=html`);
        return response.text();
    }

    /**
     * Create a shipment (needs shipments:write). `order_ref` is required and unique
     * within your key's namespace: the same one again answers 409 with the shipment
     * already created (its tracking_number), so a retry never creates a second one.
     * The person comes by `customer_id` (+ optional `address_id`) or inline (name,
     * E.164 phone, address_text + location, or request_location: true). A merchant
     * key's shipments are its own merchant's — never send merchant_id with one; a
     * courier key files under its own branch. The PIN is never returned.
     * Returns { created, data, meta } — `created` is the 201.
     */
    async createShipment(body) {
        const response = await this.send("POST", "/v1/shipments", { body: JSON.stringify(body) });
        return { created: response.status === 201, ...(await response.json()) };
    }
}
