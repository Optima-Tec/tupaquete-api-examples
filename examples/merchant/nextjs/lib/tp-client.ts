// tupaquete.net API client — SERVER-SIDE ONLY (uses Node's crypto).
//
// Never import this from a client component: the signing secret must stay on
// the server. In this example only the Route Handlers (app/api/**/route.ts,
// through lib/route-proxy.ts) touch it.
//
// Signature: HMAC-SHA256 over  METHOD \n PATH+QUERY \n TIMESTAMP_MS \n SHA256_HEX(BODY)
// sent as x-tp-key-id / x-tp-timestamp / x-tp-signature headers.
// Errors follow RFC 9457 (application/problem+json).

import { createHash, createHmac } from "node:crypto";

export interface ProblemDetail {
    status: number;
    type?: string;
    title?: string;
    detail?: string;
    request_id?: string;
}

export class ProblemDetailError extends Error {
    readonly status: number;

    constructor(readonly problem: ProblemDetail) {
        super(`${problem.status} ${problem.title ?? ""}: ${problem.detail ?? ""}`);
        this.name = "ProblemDetailError";
        this.status = problem.status;
    }
}

/**
 * How one request was signed, as an observer sees it — the viewer's server shows it to the
 * browser. The signature goes out shortened: shown whole, it could replay the same call
 * for 5 minutes.
 */
export interface SignedRequest {
    method: string;
    url: string;
    headers: { "x-tp-key-id": string; "x-tp-timestamp": string; "x-tp-signature": string };
    signing_string: string;
}

/** Told about every request a client signs (see `withObserver`). */
export type RequestObserver = (request: SignedRequest) => void;

export interface TuPaqueteClientOptions {
    keyId?: string;
    signingSecret?: string;
    baseUrl?: string;
    /** Told how each request was signed — the viewer's server uses it; your integration does not need it. */
    observer?: RequestObserver;
}

interface RequestOptions {
    body?: string;
    retryOn429?: boolean;
}

/** Filters of GET /v1/customers — every one optional; see the live API reference. */
export interface CustomerFilters {
    q?: string;
    phone?: string;
    sort?: string;
    cursor?: string;
    limit?: string;
    /** "true" adds the addresses that were switched off (after the active ones, `active: false`). */
    include_inactive_addresses?: string;
}

/** The body of PATCH /v1/customers/{id}/addresses/{addressId} — exactly one change. */
export interface AddressChange {
    /** Make it the record's default (the previous one is cleared in the same transaction). */
    isDefault?: boolean;
    /** false switches it off (nothing is deleted); true switches it back on. */
    active?: boolean;
}

/** The body of POST /v1/customers. */
export interface NewCustomer {
    name: string;
    phone: string;
    email?: string;
    /** Courier keys only: create on behalf of one of your merchants. */
    merchantId?: string;
}

/** The body of POST /v1/customers/{id}/addresses. */
export interface NewAddress {
    addressText: string;
    addressDetail?: string;
    lat: number;
    lng: number;
    isDefault?: boolean;
}

/** Filters of GET /v1/shipments — every one optional; see the live API reference. */
export interface ShipmentFilters {
    /** Comma list of assigned, in_transit, at_branch, delivered, failed, return_pending, returned, cancelled; none = all. */
    status?: string;
    /** ISO instant WITH an offset, inclusive. */
    created_from?: string;
    /** ISO instant WITH an offset, exclusive. */
    created_to?: string;
    /** A tracking number or your order_ref, exact. */
    q?: string;
    cursor?: string;
    limit?: string;
}

export class TuPaqueteClient {
    private readonly keyId: string;
    private readonly signingSecret: string;
    private readonly baseUrl: string;
    private readonly observer?: RequestObserver;

    constructor({ keyId, signingSecret, baseUrl, observer }: TuPaqueteClientOptions) {
        if (!keyId || !signingSecret) {
            throw new Error("keyId and signingSecret are required — see .env.example");
        }
        this.keyId = keyId;
        this.signingSecret = signingSecret;
        this.observer = observer;
        this.baseUrl = (baseUrl ?? "https://api.tupaquete.net").replace(/\/$/, "");
    }

    /**
     * The same client, reporting every request it signs to `observer` — a new instance, so
     * two requests served at once never share what they record. The viewer's server uses it
     * to show the browser how each call was built. Your integration does not need it.
     */
    withObserver(observer: RequestObserver): TuPaqueteClient {
        return new TuPaqueteClient({ keyId: this.keyId, signingSecret: this.signingSecret, baseUrl: this.baseUrl, observer });
    }

    /** Sign, send and parse the JSON answer. Retries once on 429 honoring Retry-After. */
    async request(method: string, pathAndQuery: string, options: RequestOptions = {}): Promise<unknown> {
        return (await this.send(method, pathAndQuery, options)).body;
    }

    /**
     * Sign and send a request; answers the status and the parsed body of a 2xx — for the
     * calls whose status carries meaning (201 created vs 200 already there) — and throws
     * ProblemDetailError for anything else. Retries once on 429 honoring Retry-After.
     */
    async send(method: string, pathAndQuery: string, options: RequestOptions = {}): Promise<{ status: number; body: unknown }> {
        const response = await this.sendRaw(method, pathAndQuery, options);
        return { status: response.status, body: await response.json() };
    }

    /**
     * Sign and send a request; answers the raw 2xx response — for the answers that are not
     * JSON (a printable label) — and throws ProblemDetailError for anything else. Retries
     * once on 429 honoring Retry-After.
     */
    async sendRaw(
        method: string,
        pathAndQuery: string,
        { body = "", retryOn429 = true }: RequestOptions = {},
    ): Promise<Response> {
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
                "user-agent": "tupaquete-example/1.0 (nextjs)",
                ...(body ? { "content-type": "application/json" } : {}),
            },
            ...(body ? { body } : {}),
            cache: "no-store",
        });

        if (response.status === 429 && retryOn429) {
            const waitSeconds = Number(response.headers.get("retry-after") ?? "1");
            await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
            // Re-sign on retry: the timestamp must be fresh.
            return this.sendRaw(method, pathAndQuery, { body, retryOn429: false });
        }

        if (!response.ok) {
            const raw = await response.text();
            let problem: ProblemDetail;
            try {
                problem = JSON.parse(raw) as ProblemDetail;
            } catch {
                // Non-JSON error (e.g. an edge/WAF block page): synthesize one.
                problem = { status: response.status, title: response.statusText, detail: raw.slice(0, 200) };
            }
            throw new ProblemDetailError(problem);
        }
        return response;
    }

    /** Track a shipment by the reference you supplied when it was created. */
    track(externalRef: string): Promise<unknown> {
        return this.request("GET", `/v1/track/${encodeURIComponent(externalRef)}`);
    }

    /**
     * One page of your end customers with their active addresses and shipment counts.
     * `q` is a substring search on name or phone; `phone` an exact E.164 match (every
     * record on that number — identity is phone + name); `cursor` comes from
     * meta.next_cursor of the previous page. The query string is part of the
     * signature: sign exactly what you send.
     */
    listCustomers(filters: CustomerFilters = {}): Promise<unknown> {
        const query = new URLSearchParams();
        for (const [name, value] of Object.entries(filters)) {
            if (value) query.set(name, value);
        }
        const qs = query.toString();
        return this.request("GET", `/v1/customers${qs ? `?${qs}` : ""}`);
    }

    /** One customer with its active addresses; 404 problem+json outside your scope. */
    /**
     * One customer with its active addresses; 404 problem+json outside your scope.
     * `includeInactive` lists the switched-off addresses too, after the active ones —
     * the ones you can switch back on with `updateCustomerAddress`.
     */
    getCustomer(id: string, includeInactive = false): Promise<unknown> {
        const qs = includeInactive ? "?include_inactive_addresses=true" : "";
        return this.request("GET", `/v1/customers/${encodeURIComponent(id)}${qs}`);
    }

    /**
     * Change one address of a customer (needs customers:write) — ONE change per call, each a
     * whole state, so the call is safe to repeat: `{ isDefault: true }` makes it the record's
     * default; `{ active: false }` switches it off — it leaves the reads unless asked for and is
     * no longer offered for new shipments, nothing is deleted; `{ active: true }` switches it back
     * on (it takes the default only if the record has none). 409 problem+json when the address is
     * the record's default and you switch it off (make another one the default first), or when a
     * switched-off address is asked to be the default; 404 when the address is not one of the
     * record's, or was replaced by a correction.
     */
    updateCustomerAddress(customerId: string, addressId: string, change: AddressChange): Promise<unknown> {
        const fields = change.isDefault ? { is_default: true } : { active: change.active === true };
        const path = `/v1/customers/${encodeURIComponent(customerId)}/addresses/${encodeURIComponent(addressId)}`;
        return this.request("PATCH", path, { body: JSON.stringify(fields) });
    }

    /**
     * Create an end customer (needs the customers:write scope). `phone` is required,
     * strict E.164. The directory comes from YOUR KEY, never from the body: a merchant
     * key creates in its own; a courier key creates a walk-in, or passes `merchantId`
     * to create on behalf of one of its merchants. Same phone + same name as a live
     * record answers 409 with `existing_id` — reuse that record instead of creating
     * another, which also makes this call safe to retry. The JSON body is part of the
     * signature: sign exactly the bytes you send.
     */
    createCustomer({ name, phone, email, merchantId }: NewCustomer): Promise<unknown> {
        const fields: Record<string, string> = { name, phone };
        if (email) fields.email = email;
        if (merchantId) fields.merchant_id = merchantId;
        return this.request("POST", "/v1/customers", { body: JSON.stringify(fields) });
    }

    /**
     * Add an address to one of your end customers (needs customers:write). `lat`/`lng`
     * are REQUIRED — the API does not geocode, so capture the point on your side (a
     * map pin, your own geocoder). One address per point: a point the record already
     * has answers 200 with the stored address (its text is never rewritten) instead of
     * a duplicate, which also makes this call safe to retry; a new one answers 201.
     * `isDefault` makes it the record's default; the first address of a record is its
     * default anyway. `created` is the 201.
     */
    async addCustomerAddress(
        customerId: string,
        { addressText, addressDetail, lat, lng, isDefault }: NewAddress,
    ): Promise<{ created: boolean; body: unknown }> {
        const fields: Record<string, unknown> = { address_text: addressText, location: { lat, lng } };
        if (addressDetail) fields.address_detail = addressDetail;
        if (isDefault) fields.is_default = true;
        const { status, body } = await this.send("POST", `/v1/customers/${encodeURIComponent(customerId)}/addresses`, {
            body: JSON.stringify(fields),
        });
        return { created: status === 201, body };
    }

    /**
     * The courier's branches (merchant keys only), active first then by name — each
     * { id, slug, name, timezone, active }. A shipment names the branch it leaves from
     * (or arrives at, for a pickup) by its slug or id.
     */
    listBranches(): Promise<unknown> {
        return this.request("GET", "/v1/branches");
    }

    /**
     * Your shipments, newest first (shipments:read AND customers:read — each carries the
     * person's name and phone). A merchant key reads its merchant's, a courier key its
     * branch's, whoever created them. `status` is a comma list (assigned, in_transit,
     * at_branch, delivered, failed, return_pending, returned, cancelled); `created_from`
     * (inclusive) and `created_to` (exclusive) are ISO instants WITH an offset; `q` is a
     * tracking number or your order_ref, exact. A cursor only works under its filters.
     * Answers { data: Shipment[], meta: { count, has_more, next_cursor } }.
     */
    listShipments(filters: ShipmentFilters = {}): Promise<unknown> {
        const query = new URLSearchParams();
        for (const [name, value] of Object.entries(filters)) {
            if (value) query.set(name, value);
        }
        const qs = query.toString();
        return this.request("GET", `/v1/shipments${qs ? `?${qs}` : ""}`);
    }

    /**
     * One shipment's label data, by tracking number: the shipment, the QR's content (the
     * URL the courier's scanner reads — send it to your printer's own QR command) and the
     * QR as SVG, the courier's name and the support phone. Everything to lay out your own
     * label. A shipment out of your key's reach is a 404, like one that does not exist.
     */
    getShipmentLabel(trackingNumber: string): Promise<unknown> {
        return this.request("GET", `/v1/shipments/${encodeURIComponent(trackingNumber)}/label`);
    }

    /**
     * The courier's printable label (80 mm thermal, Spanish), as an HTML document ready
     * for a browser's print dialog. One request per label: mind the 60-a-minute limit.
     */
    async getShipmentLabelHtml(trackingNumber: string): Promise<string> {
        const response = await this.sendRaw("GET", `/v1/shipments/${encodeURIComponent(trackingNumber)}/label?format=html`);
        return response.text();
    }

    /**
     * Create a shipment (needs shipments:write). `order_ref` is required and unique within
     * your key's namespace: the same one again answers 409 with the shipment already created
     * (its tracking_number), so a retry never creates a second one. The person comes by
     * `customer_id` (+ optional `address_id`) or inline (name, E.164 phone, address_text +
     * location, or request_location: true). A merchant key's shipments are its own
     * merchant's — never send merchant_id with one; a courier key files under its own
     * branch. The PIN is never returned. `created` is the 201.
     */
    async createShipment(shipment: Record<string, unknown>): Promise<{ created: boolean; body: unknown }> {
        const { status, body } = await this.send("POST", "/v1/shipments", { body: JSON.stringify(shipment) });
        return { created: status === 201, body };
    }
}
