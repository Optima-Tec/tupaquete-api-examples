> **Courier integration.** This copy is for the courier's own systems (ERP, order
> system). A courier key sees every shipment and customer of the business, including what
> your merchants register through the API. Merchant copies live in `examples/merchant/`.

# Next.js example

Next.js 16 (App Router) + React 19 + TypeScript — the stack our own web
panel runs on. Unlike the zero-dependency examples, this one shows the
integration inside a real frontend framework.

## Run it

```bash
cp .env.example .env    # paste your key id + signing secret
npm install
npm run dev
# → http://localhost:4325
```

## The pattern that matters

The signing secret must never reach the browser, so the split is:

- `app/api/**/route.ts` — the **Route Handlers** (server): the only code that
  reads `TP_KEY_ID` / `TP_SIGNING_SECRET`. Each one signs one upstream call
  and passes the JSON through with the same status code:
  - [`app/api/track/route.ts`](app/api/track/route.ts) — `GET /v1/track/{identifier}`
  - [`app/api/customers/route.ts`](app/api/customers/route.ts) — `GET` and
    `POST /v1/customers`
  - [`app/api/customers/[id]/route.ts`](<app/api/customers/[id]/route.ts>) —
    `GET /v1/customers/{id}`
  - [`app/api/customers/[id]/addresses/route.ts`](<app/api/customers/[id]/addresses/route.ts>) —
    `POST /v1/customers/{id}/addresses`
  - [`app/api/customers/[id]/addresses/[addressId]/route.ts`](<app/api/customers/[id]/addresses/[addressId]/route.ts>) —
    `PATCH /v1/customers/{id}/addresses/{addressId}`
  - [`app/api/routes/route.ts`](app/api/routes/route.ts) — `GET /v1/routes`
    (`status`, `driver_id`, `created_from`, `created_to`, `cursor` and `limit`
    pass through) and `POST /v1/routes` (the builder's body travels as it is;
    `201` when the route is created)
  - [`app/api/routes/available-stops/route.ts`](app/api/routes/available-stops/route.ts) —
    `GET /v1/routes/available-stops` (`q`, `cursor` and `limit` pass through)
  - [`app/api/routes/preview/route.ts`](app/api/routes/preview/route.ts) —
    `POST /v1/routes/preview`
  - [`app/api/routes/[id]/route.ts`](<app/api/routes/[id]/route.ts>) —
    `GET /v1/routes/{id}`
  - [`app/api/routes/[id]/driver/route.ts`](<app/api/routes/[id]/driver/route.ts>) —
    `PUT /v1/routes/{id}/driver` (only `driver_id` travels; `400` for a body
    without it)
  - [`app/api/routes/[id]/stops/route.ts`](<app/api/routes/[id]/stops/route.ts>) and
    [`app/api/routes/[id]/end/route.ts`](<app/api/routes/[id]/end/route.ts>) —
    `PUT /v1/routes/{id}/stops` and `/end` (the body travels as built; `400`
    without the route's `version`)
  - [`app/api/drivers/route.ts`](app/api/drivers/route.ts) — `GET /v1/drivers`
  - [`app/api/shipments/route.ts`](app/api/shipments/route.ts) —
    `GET /v1/shipments` (the list's filters and cursor pass through) and
    `POST /v1/shipments` (the wizard's body travels as it is; the API decides
    the merchant and the branch from the key)
  - [`app/api/shipments/[trackingNumber]/label/route.ts`](<app/api/shipments/[trackingNumber]/label/route.ts>) —
    `GET /v1/shipments/{tracking_number}/label`: the JSON label, or with
    `?format=html` the printable receipt, passed as `text/html` (never cached)
- [`lib/route-proxy.ts`](lib/route-proxy.ts) — what every handler shares: the
  client built from the server environment, the pass-through (JSON, or the
  receipt's HTML as `text/html`), and the `400`
  for a body a handler will not forward. Every answer that went upstream also
  carries an `x-tp-example-request` header (base64 of a JSON array): how the
  server signed each call — URL, the three signature headers with the
  signature shortened (so it can never be replayed) and the signed string.
  Your integration does not need it.
- [`lib/tp-client.ts`](lib/tp-client.ts) — the signing client (server-side
  only; uses Node's `crypto`), one method per endpoint (`track`,
  `listCustomers`, `getCustomer`, `createCustomer`, `addCustomerAddress`,
  `updateCustomerAddress`, `listRoutes`, `getRoute`, `listDrivers`,
  `listAvailableStops`, `previewRoute`, `createRoute`, `listShipments`,
  `getShipmentLabel`, `getShipmentLabelHtml`, `createShipment`).
  Copy this file into your project.
- [`app/page.tsx`](app/page.tsx) — client component: the tracking search and
  the docs pages. It never sees a credential.
- [`app/api-log/`](app/api-log) — what every demo screen asked the API: the
  page's `fetch` calls to its own Route Handlers are logged (the last 40, per
  screen) and each screen's **"{ } Respuesta del API"** button opens them —
  method, the `/v1/...` path the handler forwards to, status, request body and
  JSON answer with its `request_id`, and above the body the **signed request**
  ("Petición firmada" and "Texto que se firmó") as the server reports it. The
  **"ℹ️ Qué trae el API"** button opens the screen's legend (what comes from
  the API and what the example computes itself), so the screens themselves look
  like the admin panel's. **API notifications**: every gesture (a click, a submit, a changed
  filter, typing) opens an action; its calls join it, and once they have all
  answered one toast bottom right names the action, counts its calls and shows
  the worst status and the time — a click opens every call. Calls nobody asked
  for (the route refresh) reach only the log. The bell in the header turns
  them off.
- [`app/directory/`](app/directory) — the **Destinatarios** screen as React
  client components and hooks: search, list, the record with its addresses,
  **"Nuevo destinatario"** (`POST /v1/customers`) and **"Agregar dirección"**
  with the pin dropped on a Leaflet map over OpenStreetMap
  (`POST /v1/customers/{id}/addresses`; the same point answers `200` with the
  address already there), and the address dropdown with **"Desactivar"** and
  **"Reactivar"** (`PATCH /v1/customers/{id}/addresses/{addressId}`, one change
  per call; the switched-off addresses are read on request with
  `?include_inactive_addresses=true`). It calls only the Route Handlers above; the map
  library loads in the browser, and no map key is needed. See the
  [Node README](../node/README.md#tracking-viewer-web-ui) for what each
  control does.
- [`app/routes/`](app/routes) — the **Rutas** screen, a copy of the admin
  panel's "Rutas" section driven by `GET /v1/routes`, `GET /v1/routes/{id}`
  and `GET /v1/drivers`: the live routes in a table with expandable rows, a
  closed-routes history underneath ("Cargar más" follows the cursor), and a
  driver filter. Opening a route shows its "Línea de ruta" — the stops in
  order with their status, completion time, failure reason, window and
  POD/PIN flags; the package button lists each stop's shipments with a link
  to track them — next to a Leaflet map with the numbered stops and the
  driver's last point, coloured by its freshness. An active route refreshes
  itself every 15 seconds (the position changes at most every 10–15 s, so
  polling faster only returns the same answer); a refresh moves the driver's
  marker and keeps the map's zoom. Above the table, **"Aprobar ruta"** — the
  admin's route builder — creates routes through `GET /v1/routes/available-stops`,
  `POST /v1/routes/preview` and `POST /v1/routes`: pick the driver, search the
  stops (the API searches, with `q`), take them with a click, the "+" or a drag,
  order them by dragging or with **"Optimizar"** (the API's order, plus the
  drive's distance and time), choose how the route ends and approve it; the new
  route opens in the table. It shows only when `/api/status` lists the
  `routes:build` demo (see the
  [Node README](../node/README.md#tracking-viewer-web-ui) for the rules it
  follows). In an assigned route, **"Cambiar conductor"** changes its driver
  with `PUT /v1/routes/{id}/driver`: the popup offers the key's active drivers,
  and the API's refusal (`409 route_not_assignable`, `409 route_changed`, `422`)
  shows in it; it goes live when `/api/status` lists the `routes:driver` demo.
  An assigned or active route's detail is its editor, as in the admin:
  drag the stops still to visit, «−», «+» in «Disponibles», the end card, and
  «Guardar cambios» — `PUT /v1/routes/{id}/stops` and `/end`, each with the
  route's `version`, the warnings in amber and the three questions of a route
  under way in the admin's dialogs (`app/routes/useRouteEdit.ts`); it goes
  live when `/api/status` lists the `routes:edit` demo. The entry shows only
  when `/api/status` lists the `routes` demo, and the page widens while it is
  open.
- [`app/new-shipment/`](app/new-shipment) — the **Nuevo envío** screen, a
  copy of the admin panel's "Nuevo Envío" wizard (the same folder as the
  merchant copy's): delivery or pickup, three steps, and **"Crear Envío"**,
  which sends `POST /v1/shipments` through `/api/shipments`. A courier key
  creates in its own branch — the step shows it read-only (naming another
  answers `403 branch_forbidden`), so the body carries no `branch` — and
  the shipment is the courier's own, so only direct recipients are offered. A
  `201` shows a green card with the tracking number, "Rastrear este envío"
  and **"Imprimir recibo"** (the receipt popup of the Envíos screen, where
  `/api/status` lists `shipments:label`); a refusal, the admin's red banner with its code, fields and
  `request_id`. The entry shows only when `/api/status` lists the
  `shipments:create` demo.
- [`app/shipments/`](app/shipments) — the **Envíos** screen (the same folder as
  the merchant copy's), a copy of the admin panel's "Búsqueda de envíos" on
  `GET /v1/shipments` — a courier key sees its branch's shipments, whoever
  created them: the exact search (tracking number or `order_ref`, 400 ms after
  the last keystroke), the eight status chips (several at once), the date
  segment Hoy/Ayer/Semana/Mes/Todo (turned into `created_from`/`created_to`
  with the browser's own offset), and the list as accordion cards with **"Cargar más"**. Each
  card's printer opens the **receipt** (`GET /v1/shipments/{tracking_number}/label`)
  in a popup with two tabs: **"Recibo para imprimir"** (the `format=html`
  receipt in a sandboxed frame, and "Imprimir" opens the browser's print
  dialog) and **"Arma tu propia etiqueta"** (the JSON label: the QR drawn from
  its SVG, its content, the courier, the support phone, the person, and the
  whole answer). The entry shows when `/api/status` lists the `shipments`
  demo, the printers when it lists `shipments:label`; with the sample data
  they are disabled.
- [`app/errors/`](app/errors) — the **Errores y límites** guide: what the API
  answers when things do not go as expected, one card per family
  (authentication, permissions, isolation, invalid data, conflicts, rate
  limit, server), each case with its status, what it means and what to do.
  **"Ver respuesta"** opens a real answer (and its headers, when they
  matter); the cases tagged "en vivo" also have **"Probar"**, which sends an
  ordinary request the API refuses before writing anything through the
  Route Handlers above
  (`/api/track`, `/api/customers`, `/api/routes`) and opens the call in
  the API log.

- [`next.config.ts`](next.config.ts) — turns React's StrictMode off: under
  `next dev` it runs every effect twice, so each screen would call the API twice
  and the notifications would list calls a production build never makes.

Note the `TP_*` variables have no `NEXT_PUBLIC_` prefix — Next.js keeps
them server-side by design. Never expose them with that prefix.
