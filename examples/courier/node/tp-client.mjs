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
     * One page of your routes, newest first (courier keys, shipments:read).
     * Without `status` the API answers the live ones (assigned, active); pass a
     * comma list of assigned, active, completed, cancelled for others.
     * `driverId` narrows to one driver (ids from `listDrivers`); `createdFrom`
     * (inclusive) and `createdTo` (exclusive) are ISO instants WITH an offset.
     * `cursor` comes from `meta.next_cursor` and only works under the same
     * filters it was issued with — change a filter, start from the first page.
     * Returns { data: RouteSummary[], meta: { count, has_more, next_cursor } }.
     */
    listRoutes({ status, driverId, createdFrom, createdTo, cursor, limit } = {}) {
        const query = new URLSearchParams();
        if (status) query.set("status", status);
        if (driverId) query.set("driver_id", driverId);
        if (createdFrom) query.set("created_from", createdFrom);
        if (createdTo) query.set("created_to", createdTo);
        if (cursor) query.set("cursor", cursor);
        if (limit) query.set("limit", String(limit));
        const qs = query.toString();
        return this.request("GET", `/v1/routes${qs ? `?${qs}` : ""}`);
    }

    /**
     * One route with its stops in sequence and their actions. `position` — the
     * driver's last point with its `freshness` (live < 5 min, idle < 30,
     * offline after) — comes only while the route is `active`. The position
     * changes at most every 10–15 s, so poll no faster than every 15 s.
     * 404 problem+json for a route that is not yours.
     */
    getRoute(id) {
        return this.request("GET", `/v1/routes/${encodeURIComponent(id)}`);
    }

    /** Your drivers (courier keys, shipments:read), active first then by name — your key's branch only. */
    listDrivers() {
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
     * and `planned` (the stop ids your route already holds, comma-separated, up to 25)
     * lists them too, so one route collects and delivers.
     * Returns { data: AvailableStop[], meta: { count, has_more, next_cursor } }.
     */
    listAvailableStops({ q, planned, cursor, limit } = {}) {
        const query = new URLSearchParams();
        if (q) query.set("q", q);
        if (planned) query.set("planned", planned);
        if (cursor) query.set("cursor", cursor);
        if (limit) query.set("limit", String(limit));
        const qs = query.toString();
        return this.request("GET", `/v1/routes/available-stops${qs ? `?${qs}` : ""}`);
    }

    /**
     * The order to drive a route's stops in, with the whole drive's distance and
     * duration — asked of the optimizer, never saved (shipments:write). Each preview is
     * a call to the optimizer: ask for it when the person asks, not on every change.
     * `body` = { driver_id, stops: [2..25 stop ids], end: { mode, final_stop_id? } },
     * where mode is round_trip (the default), end_at_stop or open_path. A route with a
     * pickup is always made a round trip — ask for another end and the API corrects it
     * and says so in `warnings` (end_mode_forced). 503 optimizer_unavailable when it
     * cannot answer. Returns { data: { stops, distance_m, duration_s, warnings }, meta }.
     */
    previewRoute(body) {
        return this.request("POST", "/v1/routes/preview", { body: JSON.stringify(body) });
    }

    /**
     * Change the driver of a route that has not started (shipments:write): the driver must be
     * one listDrivers answers — your key's branch, active. The same driver again answers 200
     * and writes nothing, so a retry is safe. 409 route_not_assignable once the route has
     * started or closed; 409 route_changed if it changed at that very moment. Returns the
     * route as getRoute reads it.
     */
    changeRouteDriver(routeId, driverId) {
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
    setRouteStops(routeId, body) {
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
    setRouteEnd(routeId, body) {
        return this.request("PUT", `/v1/routes/${encodeURIComponent(routeId)}/end`, { body: JSON.stringify(body) });
    }

    /**
     * Create a route (shipments:write): the driver, 1..25 stop ids IN THE ORDER the
     * driver visits them — the preview's or your own — and how it ends. Never calls
     * the optimizer. The route is born `assigned`; the answer is the route as getRoute
     * reads it, plus `warnings`: a route with a pickup is always made a round trip — ask
     * for another end and the API corrects it and says so there (end_mode_forced). 409
     * stops_taken when another route took a stop a moment ago: list the available stops
     * again. Returns { created, data, meta } — `created` is the 201.
     */
    async createRoute(body) {
        const response = await this.send("POST", "/v1/routes", { body: JSON.stringify(body) });
        return { created: response.status === 201, ...(await response.json()) };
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
