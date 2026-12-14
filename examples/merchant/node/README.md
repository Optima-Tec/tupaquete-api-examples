> **Merchant integration.** This copy is for a *merchant* — a shop that pays a courier
> to deliver. Your API key is issued by your courier (it appears in the courier's admin
> under your merchant) and it sees **only your own shipments and customers**. The code is
> the same signing client as the courier examples; what differs is the credential and the
> built-in guide. Default port 4322 so it can run beside a courier viewer on 4321.

# Node.js example

Zero-dependency client (Node 20.6+, built-in `fetch` and `crypto`).

## Run it

```bash
cp .env.example .env    # paste your key id + signing secret
node server.mjs
# → http://localhost:4322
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

The **Nuevo envío** entry is a copy of the admin panel's "Nuevo Envío" wizard: delivery
or pickup, three steps, and at the end the exact body `POST /v1/shipments` takes. The
branch comes from `GET /v1/branches` and the recipient from your directory
(`GET /v1/customers`) — or typed in, with the point dropped on the map, or asked for by
WhatsApp. `order_ref` (required) and the package go in the last step. **"Crear Envío"** sends it through this server
(`POST /api/shipments` → `POST /v1/shipments`): the success card gives the tracking
number, the record it was filed under and any warnings, with a link to track it; a
refusal shows the admin's red banner with the status, the code, the fields and the
`request_id` — the same `order_ref` twice answers `409 order_ref_conflict` naming the
shipment already created. Beside it, "Ver el JSON que se enviaría" opens the exact body
in a popup, and the screen's legend lists what comes from the API and what the example computes itself.
With the sample data on screen "Crear Envío" stays disabled: sample data creates nothing.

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
  `getCustomer`, `createCustomer`, `addCustomerAddress`, `updateCustomerAddress`, `listBranches`).
  Copy this file into
  your project as a starting point.
- [`key-check/`](key-check/README.md) — terminal scripts to check that your key works
  (`track.mjs`, and `customers.mjs`, `branches.mjs` for more). Not part of the web example;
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
