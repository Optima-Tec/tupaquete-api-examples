> **Merchant integration.** This copy is for a *merchant* — a shop that pays a courier
> to deliver. Your API key is issued by your courier (it appears in the courier's admin
> under your merchant) and it sees **only your own shipments and customers**. The code is
> the same signing client as the courier examples; what differs is the credential and the
> built-in guide. Default port 4322 so it can run beside a courier viewer on 4321.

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
# → http://localhost:4322
```

Before writing anything, you can check from a terminal that your key works:
`dotnet run -- YOUR-REFERENCE`. Those scripts are not part of the web example —
see [`KeyCheck/README.md`](KeyCheck/README.md).

## Tracking viewer (web UI)

Run without arguments and the same app becomes a small local server that
signs requests **server-side** and serves a clean tracking UI — your secret
never reaches the browser. The page includes sample data so you can see the
UI before you have real shipments.

The **Nuevo envío** entry is a copy of the admin panel's "Nuevo Envío" wizard: delivery
or pickup, three steps, and at the end the exact body `POST /v1/shipments` takes. The
branch comes from `GET /v1/branches` (through `/api/branches`) and the recipient from
your directory (`GET /v1/customers`). "Crear Envío" posts that body to `/api/shipments`,
which signs it unchanged as `POST /v1/shipments` (the key needs `shipments:write`) and
answers with the API's own status: `201` with the tracking number, or the refusal as
problem+json — `409 order_ref_conflict` when that `order_ref` was already used. The API
decides the merchant from the key, never from this server. See the
[Node README](../node/README.md#tracking-viewer-web-ui) for the full walkthrough.

The **Envíos** entry is a copy of the admin panel's "Búsqueda de envíos", driven by
`GET /v1/shipments` through `/api/shipments` — `status`, `created_from`, `created_to`,
`q` (a tracking number or your `order_ref`, exact), `cursor` and `limit` pass through
unchanged, and a merchant key reads its merchant's (the key needs `shipments:read` and
`customers:read`). Each row's "Imprimir recibo" opens the receipt through
`/api/shipments/{tracking_number}/label`
(`GET /v1/shipments/{tracking_number}/label`) in two forms: `?format=html` answers the
courier's printable label (80 mm thermal) as `text/html` with `Cache-Control: no-store`,
ready for the browser's print dialog; without it, the JSON with everything to lay out your
own — the shipment, the QR's content and SVG, the courier and the support phone. A
shipment out of the key's reach is a `404` problem+json either way, like one that does not
exist.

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
  `AddCustomerAddressAsync`, `UpdateCustomerAddressAsync`, `ListBranchesAsync`,
  `CreateShipmentAsync`, `ListShipmentsAsync`, `GetShipmentLabelAsync`,
  `GetShipmentLabelHtmlAsync`). Copy this class into
  your project as a starting point.
- [`Program.cs`](Program.cs) — the viewer's startup, and the dispatch to the key-check commands.
- [`KeyCheck/`](KeyCheck/README.md) — terminal commands to check that your key works
  (`TrackCli.cs`, and `CustomersCli.cs`, `BranchesCli.cs` for more). Not part of the web example;
  your integration does not need them.
- [`Controllers/BranchesController.cs`](Controllers/BranchesController.cs) — the
  viewer's signing proxy for `/api/branches` (the "Nuevo envío" branch picker),
  through [`Controllers/UpstreamProxy.cs`](Controllers/UpstreamProxy.cs).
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

See the [Node example's README](../node/README.md#how-signing-works) for the
full signing walkthrough — the scheme is identical in every language.
