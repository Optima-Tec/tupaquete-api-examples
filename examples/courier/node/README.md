> **Courier integration.** This copy is for the courier's own systems (ERP, order
> system). A courier key sees every shipment and customer of the business, including what
> your merchants register through the API. Merchant copies live in `examples/merchant/`.

# Node.js example

Zero-dependency client (Node 20.6+, built-in `fetch` and `crypto`).

## Run it

```bash
cp .env.example .env    # paste your key id + signing secret
node server.mjs
# → http://localhost:4321
```

Before writing anything, you can check from a terminal that your key works:
`node key-check/track.mjs YOUR-REFERENCE`. Those scripts are not part of the web example —
see [`key-check/README.md`](key-check/README.md).

## Tracking viewer (web UI)

A small local server that signs requests **server-side** and serves a clean
tracking UI — your secret never reaches the browser. The page includes sample
data ("ver datos de ejemplo") so you can see the UI before you have real
shipments.

The **Destinatarios** entry in the side menu is a copy of the admin panel's
customer directory, driven by `GET /v1/customers` (search by name or by exact
phone, cursor paging) and `GET /v1/customers/{id}` (the record with its active
addresses, pinned on a Leaflet map over OpenStreetMap — no map key needed). The
number you type is converted to E.164 (`+506…`) on this side — the API never
assumes a country.

The writes work from the screen:

- **"Nuevo destinatario"** — `POST /v1/customers`. The phone is required; a
  `409` means that name is already on that number, and the form offers to open
  the record that is there.
- **"Agregar dirección"** — `POST /v1/customers/{id}/addresses`. You drop the
  pin on the map, because the API does not geocode. A new point answers `201`;
  a point the record already has answers `200` with that address, its text
  unchanged. The first address of a record is its default; a later one becomes
  the default only when you tick the box.
- **The address dropdown, "Desactivar" and "Reactivar"** —
  `PATCH /v1/customers/{id}/addresses/{addressId}`, one change per call. Picking
  another address in the dropdown makes it the default; "Desactivar" switches an
  address off (it leaves the list and is no longer offered for new shipments; the
  stops that used it keep it), and the default's own button is locked with the
  reason — make another one the default first, or the API answers `409`.
  "Ver direcciones desactivadas" re-reads the record with
  `?include_inactive_addresses=true` and lists them with "Reactivar".

The legend (the `ℹ️ Qué trae el API` button) says what comes from the API and what the
example computes itself.

Every screen keeps its technical side behind two buttons, so it looks like the admin's:
**`{ } Respuesta del API`** opens a popup with what the screen asked the API and what it
answered — the `/v1/…` path, the status, the JSON with a copy button and the
`request_id` — and **`ℹ️ Qué trae el API`** opens its legend.

The **Envíos** entry is the admin's «Búsqueda de envíos» on `GET /v1/shipments`: status
chips, a date segment (turned into `created_from`/`created_to`) and an exact search by tracking
number or `order_ref`, one card per shipment. The printer button — **«Imprimir recibo»**, as the
admin calls it — reads `GET /v1/shipments/{tracking_number}/label` twice over: `?format=html`,
the courier's own 80 mm receipt, shown in a sandboxed frame with a print button, and the default
JSON, the data to lay out your own label (the QR's content, to send to your printer's QR command,
and the QR as SVG). «Envío creado» offers the same receipt.

Each gesture — a click, a submitted form, a changed filter, typing in a search box —
also gets **one notification**, bottom right, once all the calls it made have answered:
what was done, how many calls, the worst status and the time. Clicking it opens every
call of that action, including the **signed request**: this server reports how it signed
each upstream call in the `x-tp-example-request` response header (base64 JSON — the URL,
the three signature headers and the text that was signed, with the signature cut to 12
characters so nothing on screen can be replayed). Background calls, like an active
route's 15-second refresh, reach only the "Respuesta del API" history. The bell in the
header turns the notifications off.

The **Guía de errores** entry (side menu, "Errores y límites") is a reference of the API's
error answers: family by family, each case with its real answer, what it means and what to
do. The ordinary ones have a "Probar" button that runs them through this server — the API
refuses them before writing anything — and the key cases (`401`) say how to reproduce them
by editing your own `.env`.

The **Rutas** entry is a copy of the admin panel's "Rutas" section, driven by
`GET /v1/routes`, `GET /v1/routes/{id}` and `GET /v1/drivers`: the live routes in a
table with expandable rows, a closed-routes history underneath ("Cargar más" follows
the cursor), and a driver filter. Opening a route shows its "Línea de ruta" — the
stops in order with their status, completion time, failure reason, window and
POD/PIN flags; the package button lists each stop's shipments with a link to track
them — next to a map with the numbered stops and the driver's last point, coloured
by its freshness. An active route refreshes itself every 15 seconds: the driver's
position changes at most every 10–15 s, so polling faster only returns the same
answer.

Above the table sits **"Aprobar ruta"**, the admin's route builder, on
`GET /v1/routes/available-stops`, `POST /v1/routes/preview` and `POST /v1/routes`
(through this server's `/api/routes/available-stops`, `/api/routes/preview` and
`POST /api/routes`). Pick the driver; the stops of your key's branch come with who is met
there and each package's tracking number, and the search goes to the API (`q`). A click,
the "+" or a drag puts a stop on the route; dragging orders them, and **"Optimizar"**
asks the API for the order — plus the whole drive's distance and time. A stop with a pickup forces the round trip, as in the admin; a switch then
sends the end you chose anyway and shows the API's correction — it makes the route a round
trip and says so in `warnings` (`end_mode_forced`). **"Aprobar
ruta"** creates the route with the stops in the order on screen, and it opens in the table
below. The list needs `customers:read` as well as `shipments:read` (each stop carries its
contact's name and phone); each preview is a call to the optimizer, so the example only asks
when the button is pressed. A route takes at most 25 stops, and only drivers of your key's
branch — the ones `GET /v1/drivers` lists; the routes list and a route's detail answer that
branch only too.

«Cambiar conductor», in an assigned route's detail, changes its driver with
`PUT /v1/routes/{id}/driver` (through this server's `PUT /api/routes/{id}/driver`): the
popup offers the key's active drivers, and the API refuses a route that has started or
closed (`409 route_not_assignable`), a route that changed at that very moment
(`409 route_changed`), and a driver of another branch or inactive (`422`).

An assigned or active route's detail is also its editor, as in the admin: drag the
stops still to visit, «−» takes one off, «+» in «Disponibles» adds one, the end card changes
how the route ends, and nothing is sent until «Guardar cambios». The admin saves both parts in
one call; the API has one address per part, so a save is `PUT /v1/routes/{id}/stops`, then
`PUT /v1/routes/{id}/end` — the end first only when the stops take off the stop the route ends
at — each with the route's `version` and each answered with the route and its `warnings`
(`end_mode_forced`, `route_completed`, `return_stop_kept`, in amber with the admin's words). A
stale `version` is `409 route_changed`: nothing is written and the route reloads. On a route
under way the API may ask first — `422 cannot_add_shelved_unconfirmed`,
`cannot_remove_dispatched_unconfirmed` or `cannot_complete_route_unconfirmed`, nothing written
— and the screen asks with the admin's dialogs («¿Ya van en el vehículo?», «¿Están en la
sucursal?», «Cerrar la ruta»), then retries with every confirmation given so far. The API names
the packages by shipment ids no read of the API returns, so the dialogs list the packages of
the stops that change.

The **Nuevo envío** entry is the admin panel's "Nuevo Envío" wizard with a courier key:
the branch is the key's own (another one answers `403 branch_forbidden`), so step 1 only
says so. The shipment is the courier's own, so the search offers only direct
recipients. **"Crear Envío"** sends the body through this server (`POST /api/shipments`
→ `POST /v1/shipments`) and shows the tracking number or the API's refusal, as in the
admin.

Expected results:

| Scenario | Result |
|----------|--------|
| Valid signature, existing reference | `200` — status + per-stop timeline printed |
| Valid signature, unknown reference | `404` problem+json (exit code 4) |
| Wrong secret | `401` — `Invalid request signature` |
| Clock skew > 5 min | `401` — `Request timestamp expired` |

## Files

- [`tp-client.mjs`](tp-client.mjs) — the signing client: HMAC-SHA256 request
  signature, RFC 9457 error handling, single retry on `429` honoring
  `Retry-After`, and one method per endpoint (`track`, `listCustomers`,
  `getCustomer`, `createCustomer`, `addCustomerAddress`, `updateCustomerAddress`, `listRoutes`,
  `getRoute`, `listDrivers`, `listAvailableStops`, `previewRoute`, `createRoute`,
  `changeRouteDriver`, `setRouteStops`, `setRouteEnd`, `listShipments`, `getShipmentLabel`,
  `getShipmentLabelHtml`, `createShipment`). Copy this file into
  your project as a starting point.
- [`key-check/`](key-check/README.md) — terminal scripts to check that your key works
  (`track.mjs`, and `customers.mjs`, `routes.mjs` for more). Not part of the web example;
  your integration does not need them.
- [`server.mjs`](server.mjs) + [`public/index.html`](public/index.html) — the
  tracking viewer: server-side signing proxy + web UI.

## How signing works

For every request the client builds this string:

```
METHOD \n PATH+QUERY \n TIMESTAMP_MS \n SHA256_HEX(BODY)
```

signs it with HMAC-SHA256 using your signing secret, and sends:

| Header | Value |
|--------|-------|
| `x-tp-key-id` | your key id (`tpk_…`) |
| `x-tp-timestamp` | Unix epoch **milliseconds** |
| `x-tp-signature` | hex HMAC-SHA256 of the signing string |

Notes that save integration time:

- Sign the **exact** path + query you send, in the same order.
- `GET` requests sign the SHA-256 of an **empty string** as the body hash.
- Timestamps outside ±5 minutes are rejected — sync your clock (NTP).
