"""Your end customers from the command line: list, search, read one — and write.

    cp .env.example .env        # then paste your credentials
    python3 key-check/customers.py                    # the directory, A to Z (first page)
    python3 key-check/customers.py ana                # name or phone containing "ana"
    python3 key-check/customers.py +50688881234       # every record on that exact number
    python3 key-check/customers.py --id <uuid>        # one record with its addresses
        #   --inactive           list the switched-off addresses too
    python3 key-check/customers.py --all              # follow the cursor to the end

    python3 key-check/customers.py --create "Ana Rojas" "8888 1234"
        # a new record, or the one already on file (409): prints its id either way
        #   --email <address>    optional
        #   --merchant <uuid>    courier keys only: create it for one of your merchants
        #                        (a merchant key's directory comes from the key itself)
    python3 key-check/customers.py --add-address <uuid> "Casa, Escazú" 9.918 -84.135
        # an address at that point (lat lng), or the one the record already has there (200)
        #   --detail "Portón negro"   optional directions for the courier
        #   --default                 make it the record's default (the first one always is)
    python3 key-check/customers.py --set-default <customer-uuid> <address-uuid>   # make it the default
    python3 key-check/customers.py --deactivate  <customer-uuid> <address-uuid>   # switch it off (not the default: 409)
    python3 key-check/customers.py --reactivate  <customer-uuid> <address-uuid>   # switch it back on

Exit codes: 0 = ok (a write that created, or found it already on file),
1 = usage/unexpected error, 4 = record not found.
"""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from tp_client import ProblemDetailError, TuPaqueteClient  # noqa: E402
from env_file import load_dotenv  # noqa: E402

# This example's country. The API never assumes one: `phone` must be E.164 as
# stored, so the conversion of what the operator types happens HERE.
DEFAULT_COUNTRY = "506"


def to_e164(text):
    """What the operator typed as a phone -> E.164 with this example's country; None when it is not a phone."""
    digits = "".join(ch for ch in text if ch.isdigit())
    if not digits or not all(ch in "0123456789 +-()." for ch in text) or len(digits) < 7:
        return None
    has_country = text.startswith("+") or (len(digits) > 8 and digits.startswith(DEFAULT_COUNTRY))
    return "+" + digits if has_country else "+" + DEFAULT_COUNTRY + digits


def filters_for(text):
    """A full phone → exact `phone`; anything else → substring `q`."""
    phone = to_e164(text)
    return {"phone": phone} if phone else {"q": text}


def coordinate(text):
    """A coordinate as typed -> a float; None when it is not one ("", "9,9", "north")."""
    try:
        value = float(text)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) else None


def take_option(args, name):
    """Take `--name value` out of `args`; None when it is not there."""
    if name not in args:
        return None
    at = args.index(name)
    value = args[at + 1] if at + 1 < len(args) else None
    del args[at:at + 2]
    return value


def take_flag(args, name):
    """Take a bare `--flag` out of `args`; True when it was there."""
    if name not in args:
        return False
    args.remove(name)
    return True


def usage(line):
    print(f"Usage: python3 key-check/customers.py {line}", file=sys.stderr)
    return 1


def format_record(record):
    counts = f"recibe {record['shipments']['received']}"
    if record["shipments"]["sent"]:
        counts += f" · envía {record['shipments']['sent']}"
    merchant = record["merchant"]["name"] if record.get("merchant") else "walk-in"
    default = next((a for a in record["addresses"] if a["is_default"]), None)
    where = default["address_text"] if default else "(no default address)"
    return f"{record['name']:<28} {record['phone'] or '-':<15} {counts:<24} {merchant:<18} {where}"


def describe_address(address):
    flag = (" [default]" if address["is_default"] else "") + (" [off]" if address.get("active") is False else "")
    where = f" ({address['location']['lat']}, {address['location']['lng']})" if address["location"] else " (no location)"
    district = f" — {address['district']['name']}, {address['district']['canton']}" if address["district"] else ""
    detail = f" — {address['address_detail']}" if address["address_detail"] else ""
    return f"{address['address_text']}{flag}{detail}{district}{where}"


def write_line(created, record_id, text):
    """One result line of a write: `created` or `existing`, then the id — easy to read back in a shell."""
    return f"{'created ' if created else 'existing'}  {record_id}  {text}"


def list_command(client, args, follow):
    filters = filters_for(" ".join(args)) if args else {}
    cursor = None
    while True:
        page = client.list_customers(sort="name", limit=50, cursor=cursor, **filters)
        for record in page["data"]:
            print(format_record(record))
        cursor = page["meta"].get("next_cursor")
        if not page["meta"].get("has_more") or not follow:
            break
    if cursor and not follow:
        print("… more records: run again with --all", file=sys.stderr)
    return 0


def show_command(client, args):
    include_inactive = take_flag(args, "--inactive")
    if not args:
        return usage("--id <uuid> [--inactive]")
    record = client.get_customer(args[0], include_inactive=include_inactive)["data"]
    print(format_record(record))
    for address in record["addresses"]:
        print(f"  - {describe_address(address)}")
    return 0


def create_command(client, args):
    email = take_option(args, "--email")
    merchant_id = take_option(args, "--merchant")
    name = args[0] if args else None
    phone = to_e164(args[1]) if len(args) > 1 else None
    if not name or not phone:
        return usage('--create "<name>" <phone> [--email <address>] [--merchant <uuid>]')
    try:
        record = client.create_customer(name, phone, email=email, merchant_id=merchant_id)["data"]
        print(write_line(True, record["id"], f"{record['name']}  {record['phone']}"))
    except ProblemDetailError as err:
        # That name is already on that number: the record is on file, so reuse it instead
        # of creating a second one. This is also what makes a retry after a timeout safe.
        if err.status != 409:
            raise
        print(write_line(False, err.problem.get("existing_id"), f"{name}  {phone}"))
        print("409: that name is already on that number, so this is the record on file.", file=sys.stderr)
    return 0


def add_address_command(client, args):
    address_detail = take_option(args, "--detail")
    is_default = take_flag(args, "--default")
    customer_id, address_text = (args + [None, None])[:2]
    lat = coordinate(args[2]) if len(args) > 2 else None
    lng = coordinate(args[3]) if len(args) > 3 else None
    if not customer_id or not address_text or lat is None or lng is None:
        return usage('--add-address <uuid> "<address>" <lat> <lng> [--detail "<directions>"] [--default]')
    # The API does not geocode: the point comes from your side (a map pin, your own geocoder).
    answer = client.add_customer_address(
        customer_id, address_text, lat, lng, address_detail=address_detail, is_default=is_default
    )
    print(write_line(answer["created"], answer["data"]["id"], describe_address(answer["data"])))
    if not answer["created"]:
        print("200: the record already had an address at this point; it comes back as stored, text unchanged.",
              file=sys.stderr)
    return 0


def change_address_command(client, args, line, **change):
    """One change of an address — the API answers the address as it is after the change."""
    customer_id, address_id = (args + [None, None])[:2]
    if not customer_id or not address_id:
        return usage(f"{line} <customer-uuid> <address-uuid>")
    answer = client.update_customer_address(customer_id, address_id, **change)
    print(f"updated   {answer['data']['id']}  {describe_address(answer['data'])}")
    return 0


COMMANDS = {
    "--id": show_command,
    "--create": create_command,
    "--add-address": add_address_command,
    "--set-default": lambda client, args: change_address_command(client, args, "--set-default", is_default=True),
    "--deactivate": lambda client, args: change_address_command(client, args, "--deactivate", active=False),
    "--reactivate": lambda client, args: change_address_command(client, args, "--reactivate", active=True),
}


def main():
    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))
    if not (os.environ.get("TP_KEY_ID") and os.environ.get("TP_SIGNING_SECRET")):
        print("Missing credentials: copy .env.example to .env, paste your key id and "
              "signing secret (admin panel → Integrations), then run again.", file=sys.stderr)
        return 1
    client = TuPaqueteClient(
        key_id=os.environ.get("TP_KEY_ID"),
        signing_secret=os.environ.get("TP_SIGNING_SECRET"),
        base_url=os.environ.get("TP_BASE_URL") or "https://api.tupaquete.net",
    )

    args = sys.argv[1:]
    follow = take_flag(args, "--all")
    try:
        command = COMMANDS.get(args[0]) if args else None
        return command(client, args[1:]) if command else list_command(client, args, follow)
    except ProblemDetailError as err:
        print(f"API error {err.status} — {err.problem.get('title')}", file=sys.stderr)
        print(f"  detail:     {err.problem.get('detail')}", file=sys.stderr)
        # A 422 names each refused field.
        for error in err.problem.get("errors", []):
            print(f"  {error.get('field')}: {error.get('message')}", file=sys.stderr)
        print(f"  request_id: {err.problem.get('request_id', 'n/a')}", file=sys.stderr)
        return 4 if err.status == 404 else 1
    except Exception as err:  # noqa: BLE001 — CLI boundary
        print(f"Request failed: {err}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
