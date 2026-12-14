# Key check — terminal scripts

These scripts are **not part of the web example.** They run in a terminal and print text, so
you can check in a minute that your key and your signature work — before you write a line of
your own. Your integration does not need them: what goes into your system is the client
([`../TpClient.php`](../TpClient.php)) called from your own server, the way
[`../server.php`](../server.php) does it.

They read the same `.env` as the example, in the folder above. Run them from the example's folder.

## Is my key working?

```bash
cp .env.example .env    # paste your key id + signing secret
php key-check/track.php YOUR-REFERENCE
```

It prints the shipment and its timeline. Exit codes: `0` found, `4` not found, `1` usage or
other error. A `401` means the key, the secret or the clock — the example's README lists each
cause.

## More checks

Your end customers:

```bash
php key-check/customers.php                 # the directory, A to Z
php key-check/customers.php ana             # name or phone containing "ana"
php key-check/customers.php "8888 1234"     # every record on that exact number
php key-check/customers.php --id <uuid>     # one record with its addresses
```

Exit codes: `0` ok, `4` not found, `1` usage or other error. A full phone
(`8888 1234`, `+50688881234`) becomes an exact `?phone=` search, converted
here to E.164 with the example's country; anything else is a `?q=` substring
search. `--all` follows the cursor to the end.

And the writes (the key needs `customers:write`):

```bash
php key-check/customers.php --create "Ana Rojas" "8888 1234" [--email ana@example.com]
php key-check/customers.php --add-address <uuid> "Casa, Escazú" 9.918 -84.135 [--detail "Portón negro"] [--default]
php key-check/customers.php --set-default <customer-uuid> <address-uuid>
php key-check/customers.php --deactivate  <customer-uuid> <address-uuid>
php key-check/customers.php --reactivate  <customer-uuid> <address-uuid>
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
php key-check/routes.php                          # the live routes (assigned, active), newest first
php key-check/routes.php --status completed,cancelled
php key-check/routes.php --driver <driver-uuid>   # one driver's routes
php key-check/routes.php <route-uuid>             # stops in order, their shipments, the driver's position
php key-check/routes.php --drivers                # your drivers, active first, with their vehicle
```

The list is cursor-paginated (`--all` follows it); a cursor only works under the
filters it was issued with, so the script sends the same ones on every page. The
driver's position comes only while the route is `active`, with its `freshness`
(`live` under 5 minutes, `idle` under 30, `offline` after). An unknown route
exits with `4`.
