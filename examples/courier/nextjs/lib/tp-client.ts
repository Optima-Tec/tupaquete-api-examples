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

/** Filters of GET /v1/routes — every one optional; see the live API reference. */
export interface RouteFilters {
    /** Comma list of assigned, active, completed, cancelled; none = the live ones (assigned, active). */
    status?: string;
    /** One driver's routes (ids from `listDrivers`). */
    driver_id?: string;
    /** ISO instant WITH an offset, inclusive. */
    created_from?: string;
    /** ISO instant WITH an offset, exclusive. */
    created_to?: string;
    cursor?: string;
    limit?: string;
}

/** Filters of GET /v1/routes/available-stops — every one optional; see the live API reference. */
export interface AvailableStopFilters {
    /** Finds a stop by its contact's name or phone, its address, or a waiting package's tracking number. */
    q?: string;
    /**
     * The stop ids the route being built already holds, comma-separated (up to 25). A merchant delivery is
     * withheld while its pickup at the merchant is outstanding; with that pickup here it is listed too.
     */
    planned?: string;
    cursor?: string;
    limit?: string;
}

/** The body of POST /v1/routes/preview and POST /v1/routes. */
export interface RouteBuild {
    driver_id: string;
    /** Stop ids from `listAvailableStops` — for a create, in the order the driver visits them. */
    stops: string[];
    /**
     * round_trip (the default), end_at_stop with final_stop_id, or open_path. A route with a pickup is always
     * made a round trip: ask for another end and the API corrects it and says so in `warnings` (end_mode_forced).
     */
    end?: { mode: string; final_stop_id?: string };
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
     * One page of your routes, newest first (courier keys, shipments:read). Without
     * `status` the API answers the live ones (assigned, active); pass a comma list of
     * assigned, active, completed, cancelled for others. `created_from` (inclusive) and
     * `created_to` (exclusive) are ISO instants WITH an offset. `cursor` comes from
     * meta.next_cursor and only works under the same filters it was issued with — change
     * a filter, start from the first page. The query string is part of the signature.
     */
    listRoutes(filters: RouteFilters = {}): Promise<unknown> {
        const query = new URLSearchParams();
        for (const [name, value] of Object.entries(filters)) {
            if (value) query.set(name, value);
        }
        const qs = query.toString();
        return this.request("GET", `/v1/routes${qs ? `?${qs}` : ""}`);
    }

    /**
     * One route with its stops in sequence and their actions. `position` — the driver's
     * last point with its `freshness` (live < 5 min, idle < 30, offline after) — comes only
     * while the route is `active`. The position changes at most every 10–15 s, so poll no
     * faster than every 15 s. 404 problem+json for a route that is not yours.
     */
    getRoute(id: string): Promise<unknown> {
        return this.request("GET", `/v1/routes/${encodeURIComponent(id)}`);
    }

    /** Your drivers (courier keys, shipments:read), active first then by name — your key's branch only. */
    listDrivers(): Promise<unknown> {
        return this.request("GET", "/v1/drivers");
    }

    /**
     * The stops your key's branch may put on a new route now — the ones the admin's
     * route builder offers: a package waits there, no live route holds it, it has a
     * location. Courier keys with shipments:read AND customers:read (each stop carries
     * its contact's name and phone). Newest waiting package first; `q` finds a stop by
     * contact, phone, address or tracking number. Every package in a stop's `actions`
     * goes on the route with the stop. A merchant delivery is withheld while its pickup at
     * the merchant is outstanding: the pickup row says how many in `withheld_deliveries`,
     * and `planned` lists them too, so one route collects and delivers.
     * Answers { data: AvailableStop[], meta: { count, has_more, next_cursor } }.
     */
    listAvailableStops(filters: AvailableStopFilters = {}): Promise<unknown> {
        const query = new URLSearchParams();
        for (const [name, value] of Object.entries(filters)) {
            if (value) query.set(name, value);
        }
        const qs = query.toString();
        return this.request("GET", `/v1/routes/available-stops${qs ? `?${qs}` : ""}`);
    }

    /**
     * The order to drive a route's stops in, with the whole drive's distance and
     * duration — asked of the optimizer, never saved (shipments:write). Each preview is
     * a call to the optimizer: ask for it when the person asks, not on every change.
     * `body.stops` takes 2..25 stop ids; `body.end.mode` is round_trip by default. A route
     * with a pickup is always made a round trip — ask for another end and the API corrects
     * it and says so in `warnings` (end_mode_forced). 503 optimizer_unavailable when it
     * cannot answer. Answers { data: { stops, distance_m, duration_s, warnings }, meta }.
     */
    previewRoute(body: RouteBuild | Record<string, unknown>): Promise<unknown> {
        return this.request("POST", "/v1/routes/preview", { body: JSON.stringify(body) });
    }

    /**
     * Change the driver of a route that has not started (shipments:write): the driver must be
     * one listDrivers answers — your key's branch, active. The same driver again answers 200
     * and writes nothing, so a retry is safe. 409 route_not_assignable once the route has
     * started or closed; 409 route_changed if it changed at that very moment. Returns the
     * route as getRoute reads it.
     */
    changeRouteDriver(routeId: string, driverId: string): Promise<unknown> {
        return this.request("PUT", `/v1/routes/${encodeURIComponent(routeId)}/driver`, { body: JSON.stringify({ driver_id: driverId }) });
    }

    /**
     * Replace the stops a route still has to visit, in order (shipments:write): add, remove and
     * reorder in one call. `body` = { version, stops: [stop ids still to visit, 0..25],
     * confirmed_loaded_shipment_ids?, confirmed_at_branch_shipment_ids?, confirm_completion? }.
     * `version` is the one getRoute answered; stops completed or failed keep their places and are
     * never listed, nor is the return to the branch (it belongs to the end). On a route under way
     * the API may ask first — 422 cannot_add_shelved_unconfirmed, cannot_remove_dispatched_unconfirmed
     * or cannot_complete_route_unconfirmed, nothing written — and the retry sends every confirmation
     * given so far. 409 route_changed when the route changed since `version`: read it again. A
     * 502 route_edited_unread means the edit WAS written but could not be read back: read the route
     * with getRoute instead of resending (a resend is refused 409). Returns the route as getRoute
     * reads it, plus `warnings`.
     */
    setRouteStops(routeId: string, body: Record<string, unknown>): Promise<unknown> {
        return this.request("PUT", `/v1/routes/${encodeURIComponent(routeId)}/stops`, { body: JSON.stringify(body) });
    }

    /**
     * Change how a route ends (shipments:write). `body` = { version, mode, final_stop_id?,
     * confirm_completion? } — mode is round_trip, end_at_stop (with final_stop_id, one of the
     * route's stops) or open_path; send final_stop_id only with end_at_stop. A route with a pickup
     * stays a round trip (warnings: end_mode_forced); waiving the return the driver is already
     * heading to with stops open is not applied (warnings: return_stop_kept) — read `warnings` to
     * know whether yours was. Returns the route as getRoute reads it, plus `warnings`.
     */
    setRouteEnd(routeId: string, body: Record<string, unknown>): Promise<unknown> {
        return this.request("PUT", `/v1/routes/${encodeURIComponent(routeId)}/end`, { body: JSON.stringify(body) });
    }

    /**
     * Create a route (shipments:write): the driver, 1..25 stop ids IN THE ORDER the
     * driver visits them — the preview's or your own — and how it ends. Never calls
     * the optimizer. The route is born `assigned`; the answer is the route as getRoute
     * reads it, plus `warnings`: a route with a pickup is always made a round trip — ask
     * for another end and the API corrects it and says so there (end_mode_forced). 409
     * stops_taken when another route took a stop a moment ago: list the available stops
     * again. `created` is the 201.
     */
    async createRoute(body: RouteBuild | Record<string, unknown>): Promise<{ created: boolean; body: unknown }> {
        const answer = await this.send("POST", "/v1/routes", { body: JSON.stringify(body) });
        return { created: answer.status === 201, body: answer.body };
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
