# tupaquete.net — API integration examples

Runnable, copy-paste-friendly examples for integrating with the
[tupaquete.net](https://tupaquete.net) courier platform API: sign a
request, track a shipment, handle errors — in five stacks.

> 📘 **Developer site:** start at
> [**optima-tec.github.io/tupaquete-api-examples**](https://optima-tec.github.io/tupaquete-api-examples/)
> — company intro, stack overview, step-by-step setup and the API catalog.
>
> ⚙️ **API reference (Scalar):** the live, always-current OpenAPI reference
> lives at [`api.tupaquete.net/v1/docs`](https://api.tupaquete.net/v1/docs).
> This repo complements it with working code and a built-in guide.
>
> 📄 **Getting started manual (PDF):** [English](docs/getting-started.pdf) ·
> [Español](docs/primeros-pasos.pdf) · [Português](docs/primeiros-passos.pdf)
> — from a new account to the first route in the admin panel, a screenshot for every
> step, and how to connect these examples to your own organization.

## Quickstart

1. Get an API key. **Courier**: your admin panel → **Integrations** → "Llaves de
   <your business>" → create key. **Merchant**: your courier issues it for you from
   your merchant panel and hands you the key id and the secret. The signing secret is
   shown **once** — store it safely.
2. Pick the copy that matches who you are, then your stack, copy `.env.example` to
   `.env`, paste your credentials, and run it (each folder's README has the exact
   commands).

Every language ships in **two copies** — the same signing client, a different
credential, default port and built-in guide — so a courier can hand the merchant
folder to its client as is:

| Stack | Runtime | Courier (sees the whole business) | Merchant (sees only its own data) |
|-------|---------|-----------------------------------|-----------------------------------|
| Node.js | Node 20.6+, zero dependencies | [`examples/courier/node`](examples/courier/node) | [`examples/merchant/node`](examples/merchant/node) |
| Python | Python 3.9+, standard library only | [`examples/courier/python`](examples/courier/python) | [`examples/merchant/python`](examples/merchant/python) |
| PHP | PHP 8.1+, `curl` extension only | [`examples/courier/php`](examples/courier/php) | [`examples/merchant/php`](examples/merchant/php) |
| C# / ASP.NET Core | .NET 8, controllers + DI, no packages | [`examples/courier/dotnet`](examples/courier/dotnet) | [`examples/merchant/dotnet`](examples/merchant/dotnet) |
| Next.js / React | Next.js 16, TypeScript, App Router | [`examples/courier/nextjs`](examples/courier/nextjs) | [`examples/merchant/nextjs`](examples/merchant/nextjs) |

### Run both sides at once

The courier viewers listen on **4321** (Next.js: 4325) and the merchant viewers on
**4322** (Next.js: 4326), so one of each runs side by side — the courier's view of
the whole business next to what one merchant is allowed to see:

```bash
(cd examples/courier/node && node server.mjs) &     # http://localhost:4321
(cd examples/merchant/node && node server.mjs) &    # http://localhost:4322
```

## How the examples are built

The screen you see when you run an example is the same in every language: one shared page
([`examples/shared/viewer-template.html`](examples/shared/viewer-template.html)) that every
server serves as is — Next.js is the exception, with its own React version. That screen is
only the shop window. What you copy into your system is two pieces of each language; the
third column is not copied — terminal scripts to check your key:

| | The signing client | The forwarding server | Key check (terminal) |
|---|---|---|---|
| Node.js | `tp-client.mjs` | `server.mjs` | `key-check/` (`track.mjs`, `customers.mjs`, `routes.mjs` / `branches.mjs`) |
| Python | `tp_client.py` | `server.py` | `key-check/` (`track.py`, `customers.py`, `routes.py` / `branches.py`) |
| PHP | `TpClient.php` | `server.php` | `key-check/` (`track.php`, `customers.php`, `routes.php` / `branches.php`) |
| ASP.NET Core | `TpClient.cs` | `Controllers/` | `KeyCheck/` (`dotnet run -- …`) |
| Next.js | `lib/tp-client.ts` | `app/api/…/route.ts` | — |

- **The signing client** builds the HMAC signature, makes the call, turns errors into a
  clear object and retries once on a `429`. It is the file to copy as is.
- **The forwarding server** shows the right pattern: the browser talks to your server, your
  server signs and calls the API. The secret never reaches the browser.
- **The key check** (`key-check/`, `KeyCheck/` in .NET) is not part of the example: terminal
  scripts that print text, to check in a minute that your key and your signature work before
  you write any code. Your integration does not need them; each folder has its README.

Where there are two names (`routes` / `branches`), the first is in the courier copy and the
second in the merchant copy.

## What each example includes

- **The signing client** — HMAC-SHA256 request signature, RFC 9457
  problem+json error handling, one automatic retry on `429` honoring
  `Retry-After`. Written to be copied into your project as-is.
- **A key check** (`key-check/`, `KeyCheck/` in .NET) — terminal scripts, not part of
  the web example: `track` checks in a minute that your key works (`node key-check/track.mjs
  REF`, `python3 key-check/track.py REF`, `php key-check/track.php REF`, `dotnet run -- REF`;
  exit codes `0` found, `4` not found, `1` error), and `customers` and `routes` / `branches`
  read and write from the terminal. Each folder's README lists the commands.
- **A visual tracking viewer** — a small local server that signs
  server-side and serves a branded web UI with two tabs: the tracking
  search (status chip + per-stop timeline) and **built-in API docs**
  (authentication walkthrough, endpoint catalog with parameters and
  plain-text sample responses). Spanish / English / Portuguese, light and
  dark theme, and a **sample-data mode** («ver datos de ejemplo» on every
  screen): made-up records that live in the page, so the screen can be seen
  before you have credentials. In that mode nothing is asked of the API and
  nothing is saved — the green notice says so — and «volver a tus …» leaves it.
- **A customers directory viewer** — in every stack, the same local server
  drives a copy of the admin panel's "Destinatarios" screen on
  `GET /v1/customers` and `GET /v1/customers/{id}`, control by control: the
  search box that filters as you type (name or exact phone), the list by name
  with shipment counts, the record card with its holder, its active addresses
  as one dropdown (the default first, "Ver ubicación" on a Leaflet map), and
  the "N records on this number" bar from the exact phone search. The writes
  work from the screen: **"Nuevo destinatario"** (`POST /v1/customers` — a
  `409` offers to open the record already there), **"Agregar dirección"**
  (`POST /v1/customers/{id}/addresses` — the point is dropped on the map, or found
  first with the map's search box, which asks OpenStreetMap: the API does not
  geocode — and the same point answers `200` with the address already there), and
  `PATCH /v1/customers/{id}/addresses/{addressId}` as in the admin: picking another
  address in the dropdown makes it the default, **"Editar"** switches an address
  off (never the default — `409`), and **"Ver N direcciones inactivas"** — shown
  only when there are any, read with `?include_inactive_addresses=true` — brings
  one back with **"Reactivar"**. A legend says what the API returns and what
  the example computes itself.
- **Screens like the admin's, the API one click away** — no JSON on the screens
  themselves: every screen has a `{ } Respuesta del API` button whose popup lists
  what the screen asked the API and what it answered (path, status, the JSON,
  request_id, a copy button), and an `ℹ️ Qué trae el API` button with its legend.
- **A routes viewer** (courier copies) — a copy of the admin panel's "Rutas"
  section on `GET /v1/routes`, `GET /v1/routes/{id}` and `GET /v1/drivers`: the
  live routes in a table with expandable rows, a driver filter, the closed-routes
  history with cursor paging, and per route the "Línea de ruta" timeline next to
  a Leaflet map with the numbered stops and the driver's last point coloured by
  its freshness (`live`, `idle`, `offline`). The API has no realtime, by design:
  **"Refrescar"** reads the route again, then waits a few seconds before the next
  read (the API allows 60 requests a minute per key); when the route's status
  changed — the driver started it, or it closed — the lists reload too, so the
  row and the detail tell the same story. Above it, **"Aprobar ruta"** builds a route like the admin's
  route builder: the stops of the key's branch (`GET /v1/routes/available-stops`),
  the optimizer's order (`POST /v1/routes/preview`) and the route created
  (`POST /v1/routes`). The key check prints the routes from the terminal (`routes`).
- **A new-shipment wizard** (both copies) — a copy of the admin panel's
  "Nuevo Envío" wizard: the branch from `GET /v1/branches` (merchant) or the key's
  own (courier) — a merchant's starts with the package collected at its store —,
  the recipient from the directory or typed in with a map pin (with the same
  OpenStreetMap search), and
  **"Crear Envío"**, which sends `POST /v1/shipments` and shows the tracking number —
  or the API's refusal, like the admin's red banner. The key check lists the branches
  from the terminal (`branches`).
- **A shipment list with each receipt** (both copies) — a copy of the admin's
  «Búsqueda de envíos» on `GET /v1/shipments`, and «Imprimir recibo»: the courier's
  80 mm receipt ready to print, or the data to lay out your own label
  (`GET /v1/shipments/{tracking_number}/label`).
- **One notification per action** — each click, form or search gets one toast, bottom
  right, with the API calls it made; opening it shows each call's answer and how the
  server **signed** it (the signature cut short, so nothing on screen can be replayed).
- **A guide to the API's errors** ("Errores y límites", both copies) — what the API
  answers when things go wrong, what it means and what your system should do: family by
  family, each case with the real answer. The ordinary ones (a record that is not yours, a
  page over 100, a phone without `+`, a cursor under other filters…) have a "Probar" button
  that runs them for real — the API refuses them before writing anything; the key cases
  (`401`) tell you how to reproduce them on your own `.env`.
- **Where each thing on screen comes from** — each screen's legend (its
  `ℹ️ Qué trae el API` button) says what the API returns and what the example
  computes itself.

## Authentication in 30 seconds

Every request carries three headers — `x-tp-key-id`, `x-tp-timestamp`
(epoch **ms**), and `x-tp-signature` — where the signature is
HMAC-SHA256 over:

```
METHOD \n PATH+QUERY \n TIMESTAMP_MS \n SHA256_HEX(BODY)
```

Timestamps outside ±5 minutes are rejected (anti-replay). Send a
`User-Agent` that identifies your integration — default library agents
are rejected by the edge's bot protection. Errors are
[RFC 9457 problem+json](https://www.rfc-editor.org/rfc/rfc9457) with a
`request_id` you can quote to support.

## Credentials and permissions

The courier issues every key from its admin panel (**Integrations**). Two kinds exist,
and the difference is what each one may see:

| Kind | Acts as | Sees |
|------|---------|------|
| **Courier key** | the whole business | every shipment and customer of the courier — the key for the courier's own ERP or order system |
| **Merchant key** | one merchant of the courier (a shop that pays it to deliver) | only that merchant's shipments and customers, never another merchant's. Issued by the courier from the merchant's panel; a merchant never issues its own. A merchant may hold several keys, one per system |

Every key carries a fixed set of permissions chosen when it is issued, by resource and
action: `shipments:read`, `shipments:write`, `customers:read`, `customers:write`.

- Each endpoint requires one permission; without it the answer is `403 insufficient_scope`.
  Write does not imply read.
- Permissions never change on an existing key. To change what your system may do, the
  courier issues a new key and revokes the old one once you have migrated. Rotating a key
  changes its secret only.
- If the courier deactivates a merchant, that merchant's keys are revoked at that moment;
  reactivating it does not bring them back.

## Keep your secret on the server

The signing secret must never reach a browser. Every viewer here follows
that rule — a local server (or, in Next.js, a Route Handler) does the
signing and the page only talks to it. Your production integration should
follow the same pattern.

## Credentials hygiene

- `.env` is git-ignored — never commit real credentials.
- The examples never embed keys in source code.
- Rotate a key immediately if its secret leaks (admin panel → Integrations).

## Developer site

The integrator site is live at
[**optima-tec.github.io/tupaquete-api-examples**](https://optima-tec.github.io/tupaquete-api-examples/)
— company intro, stack overview, getting-started steps, authentication
guide and API catalog. Its source is the [`docs/`](docs/) folder, served
via GitHub Pages.

## License & trademarks

The code in this repository is free to use for Optima Tec's commercial partners
integrating with the tupaquete.net API, and for evaluating or testing
tupaquete.net services — see the [license](LICENSE). The
TuPaquete name and logo are trademarks of Optima Tec, and API access is
governed by your service agreement and API keys.
