"""Track a shipment from the command line.

    cp .env.example .env        # then paste your credentials
    python3 key-check/track.py YOUR-REFERENCE

Exit codes: 0 = found, 1 = usage/unexpected error, 4 = reference not found.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from env_file import load_dotenv  # noqa: E402
from tp_client import ProblemDetailError, TuPaqueteClient  # noqa: E402


def format_stop(stop, index):
    when = stop["completed_at"] or "pending"
    window = (
        f" (window {stop['window_start']} -> {stop['window_end']})"
        if stop["window_start"] else ""
    )
    failure = f" — reason: {stop['failure_reason']}" if stop["failure_reason"] else ""
    return (
        f"  {index}. [{stop['status']}] {stop['type']} @ {stop['address_text']}"
        f" — {when}{window}{failure}"
    )


def main():
    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

    if len(sys.argv) < 2:
        print("Usage: python3 key-check/track.py <external-reference>", file=sys.stderr)
        return 1

    if not (os.environ.get("TP_KEY_ID") and os.environ.get("TP_SIGNING_SECRET")):
        print("Missing credentials: copy .env.example to .env, paste your key id and "
              "signing secret (admin panel → Integrations), then run again.", file=sys.stderr)
        return 1

    client = TuPaqueteClient(
        key_id=os.environ.get("TP_KEY_ID"),
        signing_secret=os.environ.get("TP_SIGNING_SECRET"),
        base_url=os.environ.get("TP_BASE_URL") or "https://api.tupaquete.net",
    )

    try:
        data = client.track(sys.argv[1])["data"]
    except ProblemDetailError as err:
        print(f"API error {err.status} — {err.problem.get('title')}", file=sys.stderr)
        print(f"  detail:     {err.problem.get('detail')}", file=sys.stderr)
        print(f"  request_id: {err.problem.get('request_id', 'n/a')}", file=sys.stderr)
        return 4 if err.status == 404 else 1
    except Exception as err:  # noqa: BLE001 — CLI boundary
        print(f"Request failed: {err}", file=sys.stderr)
        return 1

    print(f"Shipment {data['external_ref']}")
    if data.get("tracking_number"):
        print(f"  tracking: {data['tracking_number']}")
    print(f"  status:   {data['status']}")
    print(f"  service:  {data['service_type']}   priority: {data['priority']}")
    print(f"  created:  {data['created_at']}   updated: {data['updated_at']}")
    print("Timeline:")
    for index, stop in enumerate(data["stops"], start=1):
        print(format_stop(stop, index))
    return 0


if __name__ == "__main__":
    sys.exit(main())
