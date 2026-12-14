"""tupaquete.net API client — Python 3.9+, standard library only.

Every request is authenticated with an HMAC-SHA256 signature computed over:

    METHOD \n PATH+QUERY \n TIMESTAMP_MS \n SHA256_HEX(BODY)

and sent in three headers: x-tp-key-id, x-tp-timestamp, x-tp-signature.
The server rejects timestamps outside a +/-5 minute window (anti-replay),
so make sure the client machine's clock is NTP-synced.

Errors follow RFC 9457 (application/problem+json) and are raised as
ProblemDetailError so callers can branch on `status` and `problem["type"]`.
"""

import copy
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.parse
import urllib.request


class ProblemDetailError(Exception):
    """Raised for any non-2xx response. Carries the RFC 9457 problem body."""

    def __init__(self, problem):
        self.problem = problem
        self.status = int(problem.get("status", 0))
        title = problem.get("title", "")
        detail = problem.get("detail", "")
        super().__init__(f"{self.status} {title}: {detail}")


class TuPaqueteClient:
    def __init__(self, key_id, signing_secret, base_url="https://api.tupaquete.net"):
        """key_id / signing_secret come from your admin panel -> Integrations.

        The signing secret is shown ONCE at key creation.
        """
        if not key_id or not signing_secret:
            raise ValueError("key_id and signing_secret are required — see .env.example")
        self.key_id = key_id
        self.signing_secret = signing_secret
        self.base_url = base_url.rstrip("/")

    observer = None  # set only on the copies with_observer() hands out

    def with_observer(self, observer):
        """The same client, reporting every request it signs to `observer` — the viewer's
        server uses it to show the browser how each call was built. Your integration
        does not need it. A copy: the client it came from keeps reporting to no one.
        """
        observed = copy.copy(self)
        observed.observer = observer
        return observed

    def request(self, method, path_and_query, body=""):
        """Sign, send and parse the JSON answer. Retries once on 429 honoring Retry-After."""
        return self.send(method, path_and_query, body)[1]

    def send(self, method, path_and_query, body="", _retry_on_429=True, as_text=False):
        """Sign and send a request; returns (status, parsed JSON) for a 2xx — for the calls
        whose status carries meaning (201 created vs 200 already there) — and raises
        ProblemDetailError for anything else. Retries once on 429 honoring Retry-After.
        `as_text=True` returns the body as a str instead, for the answers that are a
        document rather than JSON (the printable label); errors stay problem+json."""
        timestamp = str(int(time.time() * 1000))
        body_hash = hashlib.sha256(body.encode()).hexdigest()
        signing_string = f"{method}\n{path_and_query}\n{timestamp}\n{body_hash}"
        signature = hmac.new(
            self.signing_secret.encode(), signing_string.encode(), hashlib.sha256
        ).hexdigest()

        # Tell an observer (the viewer's server) how the call was signed. The signature
        # goes out shortened: shown whole, it could replay this same call for 5 minutes.
        if self.observer is not None:
            self.observer({
                "method": method,
                "url": self.base_url + path_and_query,
                "headers": {"x-tp-key-id": self.key_id, "x-tp-timestamp": timestamp, "x-tp-signature": signature[:12] + "…"},
                "signing_string": signing_string,
            })

        headers = {
            "x-tp-key-id": self.key_id,
            "x-tp-timestamp": timestamp,
            "x-tp-signature": signature,
            # Identify your integration: default library UAs (python-urllib,
            # etc.) are rejected by the edge's bot protection.
            "user-agent": "tupaquete-example/1.0 (python)",
        }
        if body:
            headers["content-type"] = "application/json"

        req = urllib.request.Request(
            self.base_url + path_and_query,
            method=method,
            headers=headers,
            data=body.encode() if body else None,
        )
        try:
            with urllib.request.urlopen(req) as response:
                if as_text:
                    return response.status, response.read().decode("utf-8")
                return response.status, json.load(response)
        except urllib.error.HTTPError as err:
            if err.code == 429 and _retry_on_429:
                time.sleep(float(err.headers.get("Retry-After", "1")))
                # Re-sign on retry: the timestamp must be fresh.
                return self.send(method, path_and_query, body, _retry_on_429=False, as_text=as_text)
            raw = err.read().decode(errors="replace")
            try:
                problem = json.loads(raw)
            except ValueError:
                # Non-JSON error (e.g. an edge/WAF block page): synthesize one.
                problem = {"status": err.code, "title": err.reason, "detail": raw[:200]}
            raise ProblemDetailError(problem) from None

    def track(self, external_ref):
        """Track a shipment by the reference you supplied when it was created.

        Returns {"data": TrackingResponse, "meta": ...} — see the live API reference.
        """
        return self.request("GET", "/v1/track/" + urllib.parse.quote(external_ref, safe=""))

    def list_customers(self, q=None, phone=None, sort=None, cursor=None, limit=None, include_inactive=False):
        """One page of your end customers with their active addresses and shipment counts.

        `q` is a substring search on name or phone; `phone` an exact E.164 match
        (every record on that number — identity is phone + name); `sort` is
        "name" (A to Z, the admin's order) or "created_at" (oldest first, the
        default); `cursor` comes from meta["next_cursor"] of the previous page;
        `include_inactive=True` adds the addresses that were switched off (after
        the active ones, each with "active": False).
        Returns {"data": [Customer], "meta": {"count", "has_more", "next_cursor"}}.
        """
        inactive = "true" if include_inactive else None
        params = [(k, v) for k, v in (("q", q), ("sort", sort), ("phone", phone), ("cursor", cursor), ("limit", limit),
                                      ("include_inactive_addresses", inactive)) if v]
        # The query string is part of the signature: sign exactly what you send.
        query = "?" + urllib.parse.urlencode(params) if params else ""
        return self.request("GET", "/v1/customers" + query)

    def get_customer(self, customer_id, include_inactive=False):
        """One customer with its active addresses; 404 problem+json outside your scope.
        `include_inactive=True` lists the switched-off addresses too, after the active
        ones — the ones you can switch back on with `update_customer_address`.
        """
        query = "?include_inactive_addresses=true" if include_inactive else ""
        return self.request("GET", "/v1/customers/" + urllib.parse.quote(customer_id, safe="") + query)

    def create_customer(self, name, phone, email=None, merchant_id=None):
        """Create an end customer (needs the customers:write scope). `phone` is
        required, strict E.164. The directory comes from YOUR KEY, never from the
        body: a merchant key creates in its own; a courier key creates a walk-in,
        or passes `merchant_id` to create on behalf of one of its merchants. Same
        phone + same name as a live record answers 409 with `existing_id` — reuse
        that record instead of creating another, which also makes this call safe
        to retry. The JSON body is part of the signature: sign exactly the bytes
        you send.
        """
        fields = {"name": name, "phone": phone}
        if email:
            fields["email"] = email
        if merchant_id:
            fields["merchant_id"] = merchant_id
        return self.request("POST", "/v1/customers", json.dumps(fields))

    def add_customer_address(self, customer_id, address_text, lat, lng, address_detail=None, is_default=False):
        """Add an address to one of your end customers (needs customers:write).

        `lat`/`lng` are REQUIRED — the API does not geocode, so capture the point on
        your side (a map pin, your own geocoder). One address per point: a point the
        record already has answers 200 with the stored address (its text is never
        rewritten) instead of a duplicate, which also makes this call safe to retry;
        a new one answers 201. `is_default=True` makes it the record's default; the
        first address of a record is its default anyway.
        Returns {"created": bool, "data": CustomerAddress, "meta": ...} — created is the 201.
        """
        fields = {"address_text": address_text, "location": {"lat": lat, "lng": lng}}
        if address_detail:
            fields["address_detail"] = address_detail
        if is_default:
            fields["is_default"] = True
        path = "/v1/customers/" + urllib.parse.quote(customer_id, safe="") + "/addresses"
        status, answer = self.send("POST", path, json.dumps(fields))
        return {"created": status == 201, **answer}

    def update_customer_address(self, customer_id, address_id, is_default=None, active=None):
        """Change one address of a customer (needs customers:write) — ONE change per
        call, each a whole state, so the call is safe to repeat:
          is_default=True → make it the record's default (the previous one is cleared)
          active=False    → switch it off: it leaves the reads unless asked for and is no
                            longer offered for new shipments; nothing is deleted
          active=True     → switch it back on (it takes the default only if the record has none)
        409 problem+json when the address is the record's default and you switch it
        off (make another one the default first), or when a switched-off address is
        asked to be the default. 404 when the address is not one of the record's, or
        was replaced by a correction. Returns {"data": CustomerAddress, "meta": ...}.
        """
        fields = {"is_default": True} if is_default else {"active": bool(active)}
        path = "/v1/customers/" + urllib.parse.quote(customer_id, safe="") + "/addresses/" + urllib.parse.quote(address_id, safe="")
        return self.request("PATCH", path, json.dumps(fields))

    def list_routes(self, status=None, driver_id=None, created_from=None, created_to=None, cursor=None, limit=None):
        """One page of your routes, newest first (courier keys, shipments:read).

        Without `status` the API answers the live ones (assigned, active); pass a
        comma list of assigned, active, completed, cancelled for others.
        `driver_id` narrows to one driver (ids from `list_drivers`); `created_from`
        (inclusive) and `created_to` (exclusive) are ISO instants WITH an offset.
        `cursor` comes from meta["next_cursor"] and only works under the same
        filters it was issued with — change a filter, start from the first page.
        Returns {"data": [RouteSummary], "meta": {"count", "has_more", "next_cursor"}}.
        """
        params = [(k, v) for k, v in (("status", status), ("driver_id", driver_id), ("created_from", created_from),
                                      ("created_to", created_to), ("cursor", cursor), ("limit", limit)) if v]
        # The query string is part of the signature: sign exactly what you send.
        query = "?" + urllib.parse.urlencode(params) if params else ""
        return self.request("GET", "/v1/routes" + query)

    def get_route(self, route_id):
        """One route with its stops in sequence and their actions. `position` — the
        driver's last point with its `freshness` (live < 5 min, idle < 30, offline
        after) — comes only while the route is `active`. The position changes at most
        every 10–15 s, so poll no faster than every 15 s.
        404 problem+json for a route that is not yours.
        """
        return self.request("GET", "/v1/routes/" + urllib.parse.quote(route_id, safe=""))

    def list_drivers(self):
        """Your drivers (courier keys, shipments:read), active first then by name — your key's branch only."""
        return self.request("GET", "/v1/drivers")

    def list_available_stops(self, q=None, planned=None, cursor=None, limit=None):
        """The stops your key's branch may put on a new route now — the ones the admin's
        route builder offers: a package waits there, no live route holds it, it has a
        location. Courier keys with shipments:read AND customers:read (each stop carries
        its contact's name and phone). Newest waiting package first; `q` finds a stop by
        contact, phone, address or tracking number. Every package in a stop's "actions"
        goes on the route with the stop. A merchant delivery is withheld while its pickup at
        the merchant is outstanding: the pickup row says how many in "withheld_deliveries",
        and `planned` (the stop ids your route already holds, comma-separated, up to 25)
        lists them too, so one route collects and delivers.
        Returns {"data": [AvailableStop], "meta": {"count", "has_more", "next_cursor"}}.
        """
        params = [(k, v) for k, v in (("q", q), ("planned", planned), ("cursor", cursor), ("limit", limit)) if v]
        # The query string is part of the signature: sign exactly what you send.
        query = "?" + urllib.parse.urlencode(params) if params else ""
        return self.request("GET", "/v1/routes/available-stops" + query)

    def preview_route(self, body):
        """The order to drive a route's stops in, with the whole drive's distance and
        duration — asked of the optimizer, never saved (shipments:write). Each preview is
        a call to the optimizer: ask for it when the person asks, not on every change.
        `body` = {"driver_id", "stops": [2..25 stop ids], "end": {"mode", "final_stop_id"?}},
        where mode is round_trip (the default), end_at_stop or open_path. A route with a
        pickup is always made a round trip — ask for another end and the API corrects it
        and says so in "warnings" (end_mode_forced). 503 optimizer_unavailable when it
        cannot answer.
        Returns {"data": {"stops", "distance_m", "duration_s", "warnings"}, "meta": ...}.
        """
        return self.request("POST", "/v1/routes/preview", json.dumps(body))

    def change_route_driver(self, route_id, driver_id):
        """Change the driver of a route that has not started (shipments:write): the driver
        must be one `list_drivers` answers — your key's branch, active. The same driver
        again answers 200 and writes nothing, so a retry is safe. 409 route_not_assignable
        once the route has started or closed; 409 route_changed if it changed at that very
        moment. Returns the route as `get_route` reads it.
        """
        path = "/v1/routes/" + urllib.parse.quote(route_id, safe="") + "/driver"
        return self.request("PUT", path, json.dumps({"driver_id": driver_id}))

    def set_route_stops(self, route_id, body):
        """Replace the stops a route still has to visit, in order (shipments:write): add, remove
        and reorder in one call. `body` = {version, stops: [stop ids still to visit, 0..25],
        confirmed_loaded_shipment_ids?, confirmed_at_branch_shipment_ids?, confirm_completion?}.
        `version` is the one `get_route` answered; stops completed or failed keep their places and
        are never listed, nor is the return to the branch (it belongs to the end). On a route under
        way the API may ask first — 422 cannot_add_shelved_unconfirmed,
        cannot_remove_dispatched_unconfirmed or cannot_complete_route_unconfirmed, nothing written —
        and the retry sends every confirmation given so far. 409 route_changed when the route
        changed since `version`: read it again. A 502 route_edited_unread means the edit WAS
        written but could not be read back: read the route with `get_route` instead of resending
        (a resend is refused 409). Returns the route as `get_route` reads it, plus `warnings`.
        """
        path = "/v1/routes/" + urllib.parse.quote(route_id, safe="") + "/stops"
        return self.request("PUT", path, json.dumps(body))

    def set_route_end(self, route_id, body):
        """Change how a route ends (shipments:write). `body` = {version, mode, final_stop_id?,
        confirm_completion?} — mode is round_trip, end_at_stop (with final_stop_id, one of the
        route's stops) or open_path; send final_stop_id only with end_at_stop. A route with a
        pickup stays a round trip (warnings: end_mode_forced); waiving the return the driver is
        already heading to with stops open is not applied (warnings: return_stop_kept) — read
        `warnings` to know whether yours was. Returns the route as `get_route` reads it, plus
        `warnings`.
        """
        path = "/v1/routes/" + urllib.parse.quote(route_id, safe="") + "/end"
        return self.request("PUT", path, json.dumps(body))

    def create_route(self, body):
        """Create a route (shipments:write): the driver, 1..25 stop ids IN THE ORDER the
        driver visits them — the preview's or your own — and how it ends. Never calls
        the optimizer. The route is born `assigned`; the answer is the route as
        `get_route` reads it, plus "warnings": a route with a pickup is always made a
        round trip — ask for another end and the API corrects it and says so there
        (end_mode_forced). 409 stops_taken when another route took a stop a moment ago:
        list the available stops again.
        Returns {"created": bool, "data": ..., "meta": ...} — created is the 201.
        """
        status, answer = self.send("POST", "/v1/routes", json.dumps(body))
        return {"created": status == 201, **answer}

    def list_shipments(self, status=None, created_from=None, created_to=None, q=None, cursor=None, limit=None):
        """Your shipments, newest first (shipments:read AND customers:read — each carries
        the person's name and phone). A merchant key reads its merchant's, a courier key
        its branch's, whoever created them. `status` is a comma list (assigned,
        in_transit, at_branch, delivered, failed, return_pending, returned, cancelled);
        `created_from` (inclusive) and `created_to` (exclusive) are ISO instants WITH an
        offset; `q` is a tracking number or your order_ref, exact. A cursor only works
        under its filters.
        Returns {"data": [Shipment], "meta": {"count", "has_more", "next_cursor"}}.
        """
        params = [(k, v) for k, v in (("status", status), ("created_from", created_from), ("created_to", created_to),
                                      ("q", q), ("cursor", cursor), ("limit", limit)) if v]
        # The query string is part of the signature: sign exactly what you send.
        query = "?" + urllib.parse.urlencode(params) if params else ""
        return self.request("GET", "/v1/shipments" + query)

    def get_shipment_label(self, tracking_number):
        """One shipment's label data, by tracking number: the shipment, the QR's content
        (the URL the courier's scanner reads — send it to your printer's own QR command)
        and the QR as SVG, the courier's name and the support phone. Everything to lay
        out your own label. A shipment out of your key's reach is a 404, like one that
        does not exist.
        """
        return self.request("GET", "/v1/shipments/" + urllib.parse.quote(tracking_number, safe="") + "/label")

    def get_shipment_label_html(self, tracking_number):
        """The courier's printable label (80 mm thermal, Spanish), as an HTML document
        (a str) ready for a browser's print dialog. One request per label: mind the
        60-a-minute limit.
        """
        path = "/v1/shipments/" + urllib.parse.quote(tracking_number, safe="") + "/label?format=html"
        return self.send("GET", path, as_text=True)[1]

    def create_shipment(self, body):
        """Create a shipment (needs shipments:write). `order_ref` is required and unique
        within your key's namespace: the same one again answers 409 with the shipment
        already created (its tracking_number), so a retry never creates a second one.
        The person comes by `customer_id` (+ optional `address_id`) or inline (name,
        E.164 phone, address_text + location, or request_location: True). A merchant
        key's shipments are its own merchant's — never send merchant_id with one; a
        courier key files under its own branch. The PIN is never returned.
        Returns {"created": bool, "data": ..., "meta": ...} — created is the 201.
        """
        status, answer = self.send("POST", "/v1/shipments", json.dumps(body))
        return {"created": status == 201, **answer}
