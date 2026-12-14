> **Merchant integration.** This copy is for a *merchant* — a shop that pays a courier
> to deliver. Your API key is issued by your courier (it appears in the courier's admin
> under your merchant) and it sees **only your own shipments and customers**. The code is
> the same signing client as the courier examples; what differs is the credential and the
> built-in guide. Default port 4322 so it can run beside a courier viewer on 4321.

# Python example

Standard-library-only client (Python 3.9+, `urllib` + `hmac`).

## Run it

```bash
cp .env.example .env    # paste your key id + signing secret
python3 server.py
# → http://localhost:4322
```

Before writing anything, you can check from a terminal that your key works:
`python3 key-check/track.py YOUR-REFERENCE`. Those scripts are not part of the web example —
see [`key-check/README.md`](key-check/README.md).

## Tracking viewer (web UI)

A small local server ([`server.py`](server.py)) that signs requests
**server-side** and serves a clean tracking UI — your secret never reaches
the browser. The page includes sample data so you can see the UI before you
have real shipments.

The **Nuevo envío** entry is a copy of the admin panel's "Nuevo Envío" wizard: delivery
or pickup, three steps, and at the end the exact body `POST /v1/shipments` takes. The
branch comes from `GET /v1/branches` and the recipient from your directory
(`GET /v1/customers`). **"Crear Envío"** sends that body to `POST /api/shipments`,
which forwards it as-is to `POST /v1/shipments` (the key needs `shipments:write`; the
API takes your merchant from the key) and answers with the API's own status: `201` with
the tracking number, or the problem+json — `409` when that `order_ref` was already used.
See the [Node README](../node/README.md#tracking-viewer-web-ui) for the full walkthrough
of the wizard.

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
  `get_customer`, `create_customer`, `add_customer_address`, `update_customer_address`,
  `list_branches`, `list_shipments`, `get_shipment_label`, `get_shipment_label_html`, `create_shipment`). Copy this file into your project as a starting point.
- [`key-check/`](key-check/README.md) — terminal scripts to check that your key works
  (`track.py`, and `customers.py`, `branches.py` for more). Not part of the web example;
  your integration does not need them.
- [`env_file.py`](env_file.py) — the tiny `.env` loader the server and the key-check scripts share.
- [`server.py`](server.py) + [`public/index.html`](public/index.html) — the
  viewer: server-side signing proxy (`/api/track`, `/api/customers`, `/api/shipments`,
  `/api/shipments/{tracking_number}/label`, `/api/branches`,
  and the writes `POST /api/customers`, `POST /api/customers/{id}/addresses`,
  `PATCH /api/customers/{id}/addresses/{addressId}` and `POST /api/shipments`)
  + web UI with the tracking search, the "Destinatarios" directory, which
  creates records and adds addresses, and the "Nuevo envío" wizard. See the [Node README](../node/README.md#tracking-viewer-web-ui) for what the
  directory screen does.

See the [Node example's README](../node/README.md#how-signing-works) for the
full signing walkthrough — the scheme is identical in every language.
