> **Courier integration.** This copy is for the courier's own systems (ERP, order
> system). A courier key sees every shipment and customer of the business, including what
> your merchants register through the API. Merchant copies live in `examples/merchant/`.

# Python example

Standard-library-only client (Python 3.9+, `urllib` + `hmac`).

## Run it

```bash
cp .env.example .env    # paste your key id + signing secret
python3 server.py
# → http://localhost:4321
```

Before writing anything, you can check from a terminal that your key works:
`python3 key-check/track.py YOUR-REFERENCE`. Those scripts are not part of the web example —
see [`key-check/README.md`](key-check/README.md).

## Tracking viewer (web UI)

A small local server ([`server.py`](server.py)) that signs requests
**server-side** and serves a clean tracking UI — your secret never reaches
the browser. The page includes sample data so you can see the UI before you
have real shipments.

The **Rutas** entry is a copy of the admin panel's "Rutas" section, driven by
`GET /v1/routes`, `GET /v1/routes/{id}` and `GET /v1/drivers`: the live routes, a
closed-routes history that follows the cursor, a driver filter, and each route's
stops next to a map with the driver's last point. An active route refreshes itself
every 15 seconds. See the [Node README](../node/README.md#tracking-viewer-web-ui)
for the full walkthrough of the screen.

The **Nuevo envío** entry builds the body `POST /v1/shipments` takes; **"Crear Envío"**
sends it to `POST /api/shipments`, which forwards it as-is (the key needs
`shipments:write`; a courier key files under its own branch, so the body carries none)
and answers with the API's own status: `201` with the tracking number, or the
problem+json — `409` when that `order_ref` was already used.

The **Aprobar ruta** card above the routes table is a copy of the admin panel's route
builder: pick a driver, tick the stops from `GET /api/routes/available-stops` (search
and cursor pass through; the key also needs `customers:read`, since each stop carries
its contact), ask **"Optimizar"** for the order through `POST /api/routes/preview`, and
approve through `POST /api/routes`. Both writes forward the builder's body as-is (the
key needs `shipments:write`; the API judges every stop against the key's branch) and
answer with the API's own status: `201` with the route, `503` when the optimizer cannot
answer, or the problem+json — `409` when another route took a stop a moment ago.

**Cambiar conductor** hands a route that has not started to another driver through
`PUT /api/routes/{id}/driver`, which forwards only `{"driver_id": ...}` (the key needs
`shipments:write`; the driver must be one `GET /api/drivers` lists — the key's branch,
active) and answers with the API's own status: `200` with the route, or the
problem+json — `409` `route_not_assignable` once the route has started or closed,
`409` `route_changed` when it changed at that very moment, `422` `driver_not_found` or
`driver_inactive`. Only `assigned` routes can change driver.

**Editar ruta** happens in the detail of an assigned or active route, as in the admin: drag the
stops still to visit, «−» takes one off, «+» in «Disponibles» adds one, the end card changes how
the route ends, and «Guardar cambios» sends it through `PUT /api/routes/{id}/stops` and
`PUT /api/routes/{id}/end` (`PUT /v1/routes/{id}/stops` and `/end`). Each forwards the
browser's body as it was built — the route's `version`, the stops or the end, and the
confirmations (the key needs `shipments:write`) — and answers with the API's own status: `200`
with the route and its `warnings`, `409` `route_changed` when the route changed since its
`version` (nothing written), or the `422` questions of a route under way —
`cannot_add_shelved_unconfirmed`, `cannot_remove_dispatched_unconfirmed`,
`cannot_complete_route_unconfirmed` — which the screen asks with the admin's own dialogs and
retries with every confirmation given so far.

The **Envíos** entry is a copy of the admin panel's "Búsqueda de envíos":
`GET /api/shipments` forwards the status, the dates (`created_from` inclusive,
`created_to` exclusive), the exact search (`q`: a tracking number or your `order_ref`)
and the cursor to `GET /v1/shipments` as they come (the key needs `shipments:read` and
`customers:read`, since each shipment carries the person's name and phone). A merchant
key sees its merchant's shipments, a courier key its branch's. **"Imprimir recibo"**
opens the receipt from `GET /api/shipments/{tracking_number}/label`: with
`?format=html` the server answers the courier's printable label (80 mm thermal, in
Spanish) as `text/html`, ready for the browser's print dialog; without it, the JSON
carries the shipment, the QR's content and SVG, the courier and the support phone —
everything to lay out your own label. A shipment out of the key's reach is a `404`,
like one that does not exist.

Every answer of the proxy carries an `x-tp-example-request` header: base64 of the JSON
list of the requests the server signed for it (method, URL, the three `x-tp-*` headers
and the signing string), which the page shows as "Petición firmada". The signature goes
out cut to its first 12 characters — whole, it could replay that call for 5 minutes —
and the secret never leaves the server.

## Files

- [`tp_client.py`](tp_client.py) — the signing client: HMAC-SHA256 request
  signature, RFC 9457 error handling, single retry on `429` honoring
  `Retry-After`, and one method per endpoint (`track`, `list_customers`,
  `get_customer`, `create_customer`, `add_customer_address`, `update_customer_address`, `list_routes`,
  `get_route`, `list_drivers`, `list_available_stops`, `preview_route`, `create_route`,
  `change_route_driver`, `set_route_stops`, `set_route_end`, `list_shipments`, `get_shipment_label`, `get_shipment_label_html`, `create_shipment`). Copy this file into your project as a starting point.
- [`key-check/`](key-check/README.md) — terminal scripts to check that your key works
  (`track.py`, and `customers.py`, `routes.py` for more). Not part of the web example;
  your integration does not need them.
- [`env_file.py`](env_file.py) — the tiny `.env` loader the server and the key-check scripts share.
- [`server.py`](server.py) + [`public/index.html`](public/index.html) — the
  viewer: server-side signing proxy (`/api/track`, `/api/customers`, `/api/shipments`,
  `/api/shipments/{tracking_number}/label`, `/api/routes`,
  `/api/routes/{id}`, `/api/routes/available-stops`, `/api/drivers`, and the
  writes `POST /api/customers`, `POST /api/customers/{id}/addresses`,
  `PATCH /api/customers/{id}/addresses/{addressId}`, `POST /api/shipments`,
  `POST /api/routes/preview`, `POST /api/routes`, `PUT /api/routes/{id}/driver`,
  `PUT /api/routes/{id}/stops` and `PUT /api/routes/{id}/end`)
  + web UI with the tracking search, the "Destinatarios" directory, which
  creates records and adds addresses, and the "Rutas" section. See the [Node README](../node/README.md#tracking-viewer-web-ui) for what the
  directory screen does.

See the [Node example's README](../node/README.md#how-signing-works) for the
full signing walkthrough — the scheme is identical in every language.
