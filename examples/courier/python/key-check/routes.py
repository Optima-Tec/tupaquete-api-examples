"""Your routes and drivers from the command line (courier keys, shipments:read).

    cp .env.example .env        # then paste your credentials
    python3 key-check/routes.py                          # the live routes (assigned, active), newest first
    python3 key-check/routes.py --status completed,cancelled
    python3 key-check/routes.py --driver <driver-uuid>   # one driver's routes (ids from --drivers)
    python3 key-check/routes.py --all                    # follow the cursor to the end
    python3 key-check/routes.py <route-uuid>             # one route: stops in order, actions, driver's position
    python3 key-check/routes.py --drivers                # your drivers, active first

Exit codes: 0 = ok, 1 = usage/unexpected error, 4 = route not found.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from tp_client import ProblemDetailError, TuPaqueteClient  # noqa: E402
from env_file import load_dotenv  # noqa: E402


def option(args, name):
    """The value after `--name` in `args`; None when it is not there."""
    if name not in args:
        return None
    at = args.index(name)
    return args[at + 1] if at + 1 < len(args) else None


def print_routes(client, args):
    filters = {"status": option(args, "--status"), "driver_id": option(args, "--driver")}
    follow = "--all" in args
    cursor = None
    while True:
        # A cursor only works under the filters it was issued with: send the same ones every page.
        page = client.list_routes(cursor=cursor, **filters)
        for route in page["data"]:
            driver = route["driver"]["name"] if route.get("driver") else "(no driver)"
            print(f"{route['id']}  [{route['status']}]  {driver}  "
                  f"{route['stops_done']}/{route['stops_total']} stops  created {route['created_at']}")
        cursor = page["meta"].get("next_cursor")
        if not follow or not page["meta"].get("has_more"):
            break
    return 0


def format_stop(stop):
    label = "return to branch" if stop.get("return_to_base") else f"#{stop['sequence']}"
    flags = [name for name, on in (("current", stop.get("is_current")), ("POD", stop.get("pod_required")),
                                   ("PIN", stop.get("pin_required"))) if on]
    lines = [f"  {label} [{stop['status']}] {stop['address_text']}" + (f"  ({', '.join(flags)})" if flags else "")]
    for action in stop["actions"]:
        failed = f"failed: {action['failure_reason']}" if action.get("failure_reason") else "pending"
        when = action.get("completed_at") or failed
        lines.append(f"      {action['type']} {action.get('tracking_number') or '—'} [{action['status']}] {when}")
    return "\n".join(lines)


def print_route(client, route_id):
    data = client.get_route(route_id)["data"]
    paused = f" paused ({data['pause_reason']}) since {data['paused_at']}" if data.get("paused_at") else ""
    print(f"Route {data['id']} [{data['status']}]{paused}")
    print(f"  driver:  {data['driver']['name'] if data.get('driver') else '(none)'}")
    print(f"  created: {data['created_at']}   started: {data.get('started_at') or '—'}   "
          f"completed: {data.get('completed_at') or '—'}")
    # The position comes only while the route is active; freshness is the admin's live-map cut.
    position = data.get("position")
    if position:
        print(f"  position: {position['lat']}, {position['lng']}  {position['freshness']} "
              f"(recorded {position['recorded_at']})")
    print("Stops:")
    for stop in data["stops"]:
        print(format_stop(stop))
    return 0


def print_drivers(client):
    for driver in client.list_drivers()["data"]:
        print(f"{driver['id']}  {driver['name']}  {driver['vehicle_type']}{'' if driver['active'] else '  (inactive)'}")
    return 0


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
    try:
        if "--drivers" in args:
            return print_drivers(client)
        if args and not args[0].startswith("--"):
            return print_route(client, args[0])
        return print_routes(client, args)
    except ProblemDetailError as err:
        print(f"API error {err.status} — {err.problem.get('title')}", file=sys.stderr)
        print(f"  detail:     {err.problem.get('detail')}", file=sys.stderr)
        print(f"  request_id: {err.problem.get('request_id', 'n/a')}", file=sys.stderr)
        return 4 if err.status == 404 else 1
    except Exception as err:  # noqa: BLE001 — CLI boundary
        print(f"Request failed: {err}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
