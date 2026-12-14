"""Local tracking viewer — serves the web UI and signs API requests server-side.

    cp .env.example .env        # then paste your credentials
    python3 server.py
    open http://localhost:4321

The browser only ever talks to THIS server; the signing secret never leaves
it. Follow the same pattern in your production integration: sign on your
backend, never in client-side code.
"""

import base64
import json
import re
import os
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from tp_client import ProblemDetailError, TuPaqueteClient  # noqa: E402
from env_file import load_dotenv  # noqa: E402

PORT = int(os.environ.get("PORT", "4321"))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# The demos this server implements — the UI shows one entry per name, and lights
# "New customer" and "Add address" only when the server can forward those POSTs.
DEMOS = ["track", "customers", "customers:create", "customers:addresses:create", "customers:addresses:update", "shipments:create", "shipments", "shipments:label", "routes", "routes:build", "routes:driver", "routes:edit", "drivers"]


class Answer:
    """A success whose status is the API's own (201 created, 200 already there) rather than a fixed one."""

    def __init__(self, status, payload):
        self.status = status
        self.payload = payload


class HtmlAnswer:
    """The courier's printable label: an HTML document the browser prints, not JSON."""

    def __init__(self, html):
        self.html = html


class ViewerHandler(BaseHTTPRequestHandler):
    client = None  # set at startup

    def do_GET(self):  # noqa: N802 — BaseHTTPRequestHandler API
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/shipments":
            self._proxy(lambda api: api.list_shipments(**self._shipment_filters(parsed.query)))
            return
        label = re.fullmatch(r"/api/shipments/([^/]+)/label", parsed.path)
        if label:
            output = urllib.parse.parse_qs(parsed.query).get("format", [""])[0]
            self._handle_label(urllib.parse.unquote(label.group(1)), output)
            return
        if parsed.path == "/api/routes/available-stops":
            self._proxy(lambda api: api.list_available_stops(**self._available_stop_filters(parsed.query)))
            return
        if parsed.path == "/api/routes":
            self._proxy(lambda api: api.list_routes(**self._route_filters(parsed.query)))
            return
        if parsed.path.startswith("/api/routes/"):
            route_id = urllib.parse.unquote(parsed.path[len("/api/routes/"):])
            self._proxy(lambda api: api.get_route(route_id))
            return
        if parsed.path == "/api/drivers":
            self._proxy(lambda api: api.list_drivers())
            return
        if parsed.path == "/api/track":
            reference = urllib.parse.parse_qs(parsed.query).get("ref", [""])[0]
            self._handle_track(reference)
            return
        if parsed.path == "/api/customers":
            self._proxy(lambda api: api.list_customers(**self._customer_filters(parsed.query)))
            return
        if parsed.path.startswith("/api/customers/"):
            customer_id = urllib.parse.unquote(parsed.path[len("/api/customers/"):])
            include_inactive = urllib.parse.parse_qs(parsed.query).get("include_inactive_addresses", [""])[0] == "true"
            self._proxy(lambda api: api.get_customer(customer_id, include_inactive=include_inactive))
            return
        if parsed.path == "/api/status":
            # The demos this server implements — the UI shows one entry per name.
            self._send_json(200, {"configured": self.client is not None, "demos": DEMOS})
            return
        self._send_file(os.path.join(BASE_DIR, "public", "index.html"))

    def do_POST(self):  # noqa: N802 — BaseHTTPRequestHandler API
        path = urllib.parse.urlparse(self.path).path
        if path == "/api/shipments":
            self._handle_create_shipment()
            return
        if path == "/api/routes/preview":
            self._handle_route_build(write=False)
            return
        if path == "/api/routes":
            self._handle_route_build(write=True)
            return
        if path == "/api/customers":
            self._handle_create_customer()
            return
        if path.startswith("/api/customers/") and path.endswith("/addresses"):
            customer_id = urllib.parse.unquote(path[len("/api/customers/"):-len("/addresses")])
            self._handle_add_address(customer_id)
            return
        self._send_json(404, {"detail": "Not found"})

    def do_PATCH(self):  # noqa: N802 — BaseHTTPRequestHandler API
        path = urllib.parse.urlparse(self.path).path
        match = re.fullmatch(r"/api/customers/([^/]+)/addresses/([^/]+)", path)
        if match:
            self._handle_update_address(urllib.parse.unquote(match.group(1)), urllib.parse.unquote(match.group(2)))
            return
        self._send_json(404, {"detail": "Not found"})

    def do_PUT(self):  # noqa: N802 — BaseHTTPRequestHandler API
        path = urllib.parse.urlparse(self.path).path
        match = re.fullmatch(r"/api/routes/([^/]+)/driver", path)
        if match:
            self._handle_driver_change(urllib.parse.unquote(match.group(1)))
            return
        match = re.fullmatch(r"/api/routes/([^/]+)/(stops|end)", path)
        if match:
            self._handle_route_edit(urllib.parse.unquote(match.group(1)), match.group(2))
            return
        self._send_json(404, {"detail": "Not found"})

    def _read_json_body(self, limit=10_000):
        """The browser's JSON body, or None when it is not JSON — capped, these are small forms."""
        length = int(self.headers.get("content-length") or 0)
        if length <= 0 or length > limit:
            return None
        try:
            return json.loads(self.rfile.read(length))
        except ValueError:
            return None

    def _handle_create_customer(self):
        """POST /v1/customers. Only the fields of the form travel upstream — never a
        merchant or a tenant from the browser: the directory comes from the key. The
        API answers 201, or 409 with `existing_id` when that name already exists on
        that number; both reach the browser as they are."""
        fields = self._read_json_body()
        if not isinstance(fields, dict):
            self._send_json(400, {"detail": "Expected a JSON body with name and phone"})
            return
        self._proxy(lambda api: api.create_customer(fields.get("name"), fields.get("phone"), fields.get("email")), 201)

    def _handle_add_address(self, customer_id):
        """POST /v1/customers/{id}/addresses. The form's fields travel upstream and
        nothing else — the record's directory is checked by the API against the key.
        The API's own status reaches the browser: 201 for a new address, 200 when
        the record already had one at that point."""
        fields = self._read_json_body()
        if not isinstance(fields, dict) or not isinstance(fields.get("location"), dict):
            self._send_json(400, {"detail": "Expected a JSON body with address_text and location { lat, lng }"})
            return

        def call(api):
            answer = api.add_customer_address(
                customer_id,
                fields.get("address_text"),
                fields["location"].get("lat"),
                fields["location"].get("lng"),
                address_detail=fields.get("address_detail"),
                is_default=bool(fields.get("is_default")),
            )
            created = answer.pop("created")
            return Answer(201 if created else 200, answer)

        self._proxy(call)

    def _handle_update_address(self, customer_id, address_id):
        """PATCH /v1/customers/{id}/addresses/{addressId}. One change per request —
        {"is_default": true}, {"active": false} or {"active": true} — and the API's
        own answer reaches the browser: 200 with the address, 409 when the change is
        refused (switching off the default, making a switched-off address the
        default), 404 when the address is not one of the record's."""
        fields = self._read_json_body()
        one_change = isinstance(fields, dict) and ((fields.get("is_default") is True) != isinstance(fields.get("active"), bool))
        if not one_change:
            self._send_json(400, {"detail": "Expected a JSON body with exactly one change: is_default true, active false, or active true"})
            return
        self._proxy(lambda api: api.update_customer_address(
            customer_id, address_id, is_default=fields.get("is_default") is True, active=fields.get("active")
        ))

    def _handle_create_shipment(self):
        """POST /v1/shipments. The wizard's body travels upstream as the browser built it —
        the API decides the merchant and the branch from the key, never from this server.
        The API's own status reaches the browser: 201 with the tracking number, or the refusal."""
        body = self._read_json_body(limit=20_000)
        if not isinstance(body, dict):
            self._send_json(400, {"detail": "Expected a JSON body with the shipment"})
            return

        def call(api):
            answer = api.create_shipment(body)
            created = answer.pop("created")
            return Answer(201 if created else 200, answer)

        self._proxy(call)

    def _handle_route_build(self, write):
        """POST /v1/routes/preview and POST /v1/routes. The builder's body — the driver, the stop
        ids and how the route ends — travels upstream as the browser built it; the API judges
        every stop against the key's branch, never this server."""
        body = self._read_json_body()
        if not isinstance(body, dict):
            self._send_json(400, {"detail": "Expected a JSON body with the driver and the stops"})
            return

        def call(api):
            if not write:
                return api.preview_route(body)
            answer = api.create_route(body)
            created = answer.pop("created")
            return Answer(201 if created else 200, answer)

        self._proxy(call)

    def _handle_driver_change(self, route_id):
        """PUT /v1/routes/{id}/driver. Only the driver id travels upstream; the API judges the
        route and the driver against the key's branch, never this server."""
        body = self._read_json_body()
        if not isinstance(body, dict) or not isinstance(body.get("driver_id"), str):
            self._send_json(400, {"detail": "Expected a JSON body with driver_id"})
            return
        self._proxy(lambda api: api.change_route_driver(route_id, body["driver_id"]))

    def _handle_route_edit(self, route_id, part):
        """PUT /v1/routes/{id}/stops and PUT /v1/routes/{id}/end. The browser's body — the version,
        the stops or the end, and the confirmations — travels upstream as it was built; the API
        judges the route, the stops and every confirmation against the key's branch, never this
        server."""
        body = self._read_json_body()
        if not isinstance(body, dict) or not isinstance(body.get("version"), int):
            self._send_json(400, {"detail": "Expected a JSON body with the route's version"})
            return
        if part == "stops":
            self._proxy(lambda api: api.set_route_stops(route_id, body))
        else:
            self._proxy(lambda api: api.set_route_end(route_id, body))

    def _handle_label(self, tracking_number, output):
        """GET /v1/shipments/{tracking_number}/label — the data (JSON) or the printable label (HTML)."""
        if output == "html":
            self._proxy(lambda api: HtmlAnswer(api.get_shipment_label_html(tracking_number)))
            return
        self._proxy(lambda api: api.get_shipment_label(tracking_number))

    def _handle_track(self, reference):
        if not reference:
            self._send_json(400, {"detail": "Missing ?ref= parameter"})
            return
        self._proxy(lambda api: api.track(reference))

    @staticmethod
    def _customer_filters(query):
        """The browser's filters pass through untouched; only the signature is added here."""
        params = urllib.parse.parse_qs(query)
        filters = {name: params[name][0] for name in ("q", "phone", "sort", "cursor", "limit") if name in params}
        if params.get("include_inactive_addresses", [""])[0] == "true":
            filters["include_inactive"] = True
        return filters

    @staticmethod
    def _available_stop_filters(query):
        """GET /v1/routes/available-stops — the search, the planned stops and the cursor pass through; only the signature is added here."""
        params = urllib.parse.parse_qs(query)
        return {name: params[name][0] for name in ("q", "planned", "cursor", "limit") if name in params}

    @staticmethod
    def _route_filters(query):
        """GET /v1/routes — the browser's filters and cursor pass through; only the signature is added here."""
        params = urllib.parse.parse_qs(query)
        names = ("status", "driver_id", "created_from", "created_to", "cursor", "limit")
        return {name: params[name][0] for name in names if name in params}

    @staticmethod
    def _shipment_filters(query):
        """GET /v1/shipments — the browser's filters and cursor pass through; only the signature is added here."""
        params = urllib.parse.parse_qs(query)
        names = ("status", "created_from", "created_to", "q", "cursor", "limit")
        return {name: params[name][0] for name in names if name in params}

    def _proxy(self, call, ok_status=200):
        """Sign and forward one upstream call; problem+json and transport errors pass through as JSON."""
        if self.client is None:
            self._send_json(503, {"code": "not_configured", "detail": "Server credentials not configured — see .env.example"})
            return
        # The viewer shows how each upstream call was signed: the client reports it, and it
        # travels back in a header (the signature shortened — see tp_client.py). One list
        # per request, on a copy of the client: concurrent requests never share it.
        signed = []
        api = self.client.with_observer(signed.append)

        def trace():
            encoded = json.dumps(signed, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            return {"x-tp-example-request": base64.b64encode(encoded).decode("ascii")}

        try:
            result = call(api)
            if isinstance(result, HtmlAnswer):
                self._send_html(result.html.encode("utf-8"), trace())
            elif isinstance(result, Answer):
                self._send_json(result.status, result.payload, trace())
            else:
                self._send_json(ok_status, result, trace())
        except ProblemDetailError as err:
            self._send_json(err.status or 502, err.problem, trace())
        except Exception as err:  # noqa: BLE001 — server boundary
            self._send_json(502, {"detail": f"Upstream request failed: {err}"}, trace())

    def _send_json(self, status, payload, extra_headers=None):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("cache-control", "no-store")
        for name, value in (extra_headers or {}).items():
            self.send_header(name, value)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path):
        with open(path, "rb") as file:
            self._send_html(file.read())

    def _send_html(self, body, extra_headers=None):
        """An HTML document — the viewer's page, or the courier's printable label — never cached."""
        self.send_response(200)
        self.send_header("content-type", "text/html; charset=utf-8")
        self.send_header("cache-control", "no-store")
        for name, value in (extra_headers or {}).items():
            self.send_header(name, value)
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):  # quieter default logging
        sys.stderr.write("%s — %s\n" % (self.address_string(), fmt % args))


def main():
    load_dotenv(os.path.join(BASE_DIR, ".env"))
    if os.environ.get("TP_KEY_ID") and os.environ.get("TP_SIGNING_SECRET"):
        ViewerHandler.client = TuPaqueteClient(
            key_id=os.environ.get("TP_KEY_ID"),
            signing_secret=os.environ.get("TP_SIGNING_SECRET"),
            base_url=os.environ.get("TP_BASE_URL") or "https://api.tupaquete.net",
        )
    else:
        print("⚠ No credentials found: copy .env.example to .env, paste your key id "
              "and signing secret, and restart. The UI will walk you through it.")
    print(f"Tracking viewer ready on http://localhost:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), ViewerHandler).serve_forever()


if __name__ == "__main__":
    main()
