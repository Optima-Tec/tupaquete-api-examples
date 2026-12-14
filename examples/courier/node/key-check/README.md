# Key check — terminal scripts

These scripts are **not part of the web example.** They run in a terminal and print text, so
you can check in a minute that your key and your signature work — before you write a line of
your own. Your integration does not need them: what goes into your system is the client
([`../tp-client.mjs`](../tp-client.mjs)) called from your own server, the way
[`../server.mjs`](../server.mjs) does it.

They read the same `.env` as the example, in the folder above. Run them from the example's
folder.

## Is my key working?

```bash
cp .env.example .env    # paste your key id + signing secret
node key-check/track.mjs YOUR-REFERENCE
```

It prints the shipment and its timeline. Exit codes: `0` found, `4` not found, `1` usage or
other error. A `401` means the key, the secret or the clock — the example's README lists each
cause.

## More checks

Your end customers:

```bash
node key-check/customers.mjs                 # the directory, A to Z
node key-check/customers.mjs ana             # name or phone containing "ana"
node key-check/customers.mjs "8888 1234"     # every record on that exact number
node key-check/customers.mjs --id <uuid>     # one record with its addresses
```

Exit codes: `0` ok, `4` not found, `1` usage or other error. A full phone
(`8888 1234`, `+50688881234`) becomes an exact `?phone=` search, converted
here to E.164 with the example's country; anything else is a `?q=` substring
search. `--all` follows the cursor to the end.

And the writes (the key needs `customers:write`):

```bash
node key-check/customers.mjs --create "Ana Rojas" "8888 1234" [--email ana@example.com]
node key-check/customers.mjs --add-address <uuid> "Casa, Escazú" 9.918 -84.135 [--detail "Portón negro"] [--default]
node key-check/customers.mjs --set-default <customer-uuid> <address-uuid>
node key-check/customers.mjs --deactivate  <customer-uuid> <address-uuid>
node key-check/customers.mjs --reactivate  <customer-uuid> <address-uuid>
```

Both print `created <id>` or `existing <id>`, and both are safe to run twice —
what an order import needs. `--create` answers `existing` when that name is
already on that number: the API's `409` carries the record's id, so the script
reuses it instead of creating a second one. `--add-address` needs the point,
because the API does not geocode — the coordinates come from your side (a map
pin, your own geocoder). A point the record already has answers `existing`
with the address as stored (the API's `200`), its text unchanged. The first
address of a record is its default; `--default` makes a new one the default. A
courier key may add `--merchant <uuid>` to create the record for one of its
merchants; a merchant key never sends it, since its directory comes from the key.

The three `PATCH /v1/customers/{id}/addresses/{addressId}` commands change one address
each and print `updated <id>`: `--set-default` makes it the record's default (the
previous one is cleared in the same transaction), `--deactivate` switches it off — it
leaves the reads unless you ask for them with `--id <uuid> --inactive`, and is no longer
offered for new shipments; nothing is deleted, the stops that used it keep it — and
`--reactivate` switches it back on. Each is a whole state, so running one twice answers
the same address. The default cannot be switched off: the API answers `409` — make
another address the default first. A switched-off address cannot be made the default
either (`409`): switch it back on first.

Your routes and drivers (courier keys, `shipments:read`):

```bash
node key-check/routes.mjs                          # the live routes (assigned, active), newest first
node key-check/routes.mjs --status completed,cancelled
node key-check/routes.mjs --driver <driver-uuid>   # one driver's routes
node key-check/routes.mjs <route-uuid>             # stops in order, their shipments, the driver's position
node key-check/routes.mjs --drivers                # your drivers, active first, with their vehicle
```

The list is cursor-paginated (`--all` follows it); a cursor only works under the
filters it was issued with, so the script sends the same ones on every page. The
driver's position comes only while the route is `active`, with its `freshness`
(`live` under 5 minutes, `idle` under 30, `offline` after). An unknown route
exits with `4`.
