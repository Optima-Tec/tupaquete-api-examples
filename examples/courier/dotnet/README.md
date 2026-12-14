> **Courier integration.** This copy is for the courier's own systems (ERP, order
> system). A courier key sees every shipment and customer of the business, including what
> your merchants register through the API. Merchant copies live in `examples/merchant/`.

# C# / ASP.NET Core example

Modern .NET 8 (not .NET Framework), no external packages (`HttpClient` +
`HMACSHA256`). The viewer uses classic ASP.NET Core **MVC-style
controllers** with dependency injection — the structure most corporate
.NET codebases already follow:

- [`Controllers/TrackingController.cs`](Controllers/TrackingController.cs) —
  API controller; receives the per-request signing proxy
  (`Controllers/UpstreamProxy.cs`) via constructor injection.
- [`Controllers/HomeController.cs`](Controllers/HomeController.cs) — serves
  the viewer UI.
- `Program.cs` registers `TpClient` as a singleton, the proxy and its trace
  as scoped, and maps controllers.

## Run it

```bash
cp .env.example .env    # paste your key id + signing secret
dotnet run
# → http://localhost:4321
```

Before writing anything, you can check from a terminal that your key works:
`dotnet run -- YOUR-REFERENCE`. Those scripts are not part of the web example —
see [`KeyCheck/README.md`](KeyCheck/README.md).

## Tracking viewer (web UI)

Run without arguments and the same app becomes a small local server that
signs requests **server-side** and serves a clean tracking UI — your secret
never reaches the browser. The page includes sample data so you can see the
UI before you have real shipments.

The **Rutas** entry is a copy of the admin panel's "Rutas" section, driven by
`GET /v1/routes`, `GET /v1/routes/{id}` and `GET /v1/drivers` through
`/api/routes`, `/api/routes/{id}` and `/api/drivers`: the live routes with a
closed-routes history, a driver filter, and each route's stops on a map with the
driver's last point. See the [Node README](../node/README.md#tracking-viewer-web-ui)
for the full walkthrough.

The **Nuevo envío** wizard's "Crear Envío" posts its body to `/api/shipments`, which
signs it unchanged as `POST /v1/shipments` (the key needs `shipments:write`) and answers
with the API's own status: `201` with the tracking number, or the refusal as
problem+json — `409 order_ref_conflict` when that `order_ref` was already used. A
courier key files the shipment under its own branch.

The **Envíos** entry is a copy of the admin panel's "Búsqueda de envíos", driven by
`GET /v1/shipments` through `/api/shipments` — `status`, `created_from`, `created_to`,
`q` (a tracking number or your `order_ref`, exact), `cursor` and `limit` pass through
unchanged, and a courier key reads its branch's (the key needs `shipments:read` and
`customers:read`). Each row's "Imprimir recibo" opens the receipt through
`/api/shipments/{tracking_number}/label`
(`GET /v1/shipments/{tracking_number}/label`) in two forms: `?format=html` answers the
courier's printable label (80 mm thermal) as `text/html` with `Cache-Control: no-store`,
ready for the browser's print dialog; without it, the JSON with everything to lay out your
own — the shipment, the QR's content and SVG, the courier and the support phone. A
shipment out of the key's reach is a `404` problem+json either way, like one that does not
exist.

The **Aprobar ruta** builder works through three routes, each signed unchanged:
`/api/routes/available-stops` (`GET /v1/routes/available-stops`, the stops your key's
branch may route now — `q`, `cursor` and `limit` pass through; the key needs
`shipments:read` and `customers:read`), `POST /api/routes/preview`
(`POST /v1/routes/preview`, the optimizer's order and the whole drive's distance and
duration, never saved — each preview is a call to the optimizer, so ask for it only when the
person does) and `POST /api/routes` (`POST /v1/routes`, the route in the order given,
born `assigned`). Both writes need `shipments:write` and answer with the API's own status:
`201` with the new route, or the refusal as problem+json — `409 stops_taken` when another
route took a stop a moment ago, `422 driver_not_found` when the driver is not of the
key's branch.

**Cambiar conductor** hands a route that has not started to another driver through
`PUT /api/routes/{id}/driver` (`PUT /v1/routes/{id}/driver`), which signs only
`{"driver_id": ...}` (the key needs `shipments:write`; the driver must be one
`/api/drivers` lists — the key's branch, active) and answers with the API's own status:
`200` with the route, or the refusal as problem+json — `409 route_not_assignable` once
the route has started or closed, `409 route_changed` when it changed at that very
moment, `422 driver_not_found` or `422 driver_inactive`. Only `assigned` routes can
change driver.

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

Every answer that went upstream carries an `x-tp-example-request` header: base64 of
a UTF-8 JSON array with one entry per signed call — `method`, `url`, `headers` (key id,
timestamp and the signature cut to its first 12 hex characters, since a whole one could
replay the call for 5 minutes) and `signing_string`. The viewer decodes it for its
"Petición firmada" detail. `TpClient.WithObserver` reports each signed call; the scoped
[`Controllers/UpstreamProxy.cs`](Controllers/UpstreamProxy.cs), which every API controller
goes through, gives each browser request its own
[`SignedRequestTrace`](Controllers/SignedRequestTrace.cs), so the shared client never holds
per-request state. Your integration does not need either.

## Files

- [`TpClient.cs`](TpClient.cs) — the signing client: HMAC-SHA256 request
  signature, RFC 9457 error handling, single retry on `429` honoring
  `Retry-After`, and one method per endpoint (`TrackAsync`,
  `ListCustomersAsync`, `GetCustomerAsync`, `CreateCustomerAsync`,
  `AddCustomerAddressAsync`, `UpdateCustomerAddressAsync`, `ListRoutesAsync`, `GetRouteAsync`,
  `ListDriversAsync`, `ListAvailableStopsAsync`, `PreviewRouteAsync`, `CreateRouteAsync`,
  `ChangeRouteDriverAsync`, `SetRouteStopsAsync`, `SetRouteEndAsync`, `CreateShipmentAsync`, `ListShipmentsAsync`, `GetShipmentLabelAsync`,
  `GetShipmentLabelHtmlAsync`). Copy this class into your project as a starting
  point.
- [`Program.cs`](Program.cs) — the viewer's startup, and the dispatch to the key-check commands.
- [`KeyCheck/`](KeyCheck/README.md) — terminal commands to check that your key works
  (`TrackCli.cs`, and `CustomersCli.cs`, `RoutesCli.cs` for more). Not part of the web example;
  your integration does not need them.
- [`Controllers/RoutesController.cs`](Controllers/RoutesController.cs) and
  [`Controllers/DriversController.cs`](Controllers/DriversController.cs) — the
  viewer's signing proxy for `/api/routes`, `/api/routes/{id}` and `/api/drivers`
  (the "Rutas" screen), sharing
  [`Controllers/UpstreamProxy.cs`](Controllers/UpstreamProxy.cs).
- [`Controllers/TrackingController.cs`](Controllers/TrackingController.cs) and
  [`Controllers/CustomersController.cs`](Controllers/CustomersController.cs) —
  the viewer's signing proxy (`/api/track`, `/api/customers`, and the two
  writes `POST /api/customers` and `POST /api/customers/{id}/addresses`); the
  UI in [`public/index.html`](public/index.html) has the tracking search and
  the "Destinatarios" directory, which creates records, adds addresses, picks the default and switches
  addresses off and back on.
  See the [Node README](../node/README.md#tracking-viewer-web-ui) for what the
  directory screen does.
- [`Controllers/ShipmentsController.cs`](Controllers/ShipmentsController.cs) —
  `POST /api/shipments`, the "Nuevo envío" wizard's create.
- [`Controllers/ShipmentReadsController.cs`](Controllers/ShipmentReadsController.cs) —
  `GET /api/shipments` and `GET /api/shipments/{tracking_number}/label`, the "Envíos"
  screen and its receipt.
- [`Controllers/RouteBuildingController.cs`](Controllers/RouteBuildingController.cs) —
  `/api/routes/available-stops`, `POST /api/routes/preview` and `POST /api/routes`, the
  "Aprobar ruta" builder.
- [`Controllers/RouteDriverController.cs`](Controllers/RouteDriverController.cs) —
  `PUT /api/routes/{id}/driver`, "Cambiar conductor".
- [`Controllers/RouteEditingController.cs`](Controllers/RouteEditingController.cs) —
  `PUT /api/routes/{id}/stops` and `PUT /api/routes/{id}/end`, editing a route from its detail.

See the [Node example's README](../node/README.md#how-signing-works) for the
full signing walkthrough — the scheme is identical in every language.
