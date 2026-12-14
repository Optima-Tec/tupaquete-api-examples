"""The courier's branches from the command line (merchant keys only).
A shipment names the branch it leaves from (or arrives at, for a pickup) by its slug or id.

    cp .env.example .env        # then paste your credentials
    python3 key-check/branches.py

Exit codes: 0 = ok, 1 = usage/unexpected error.
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from tp_client import ProblemDetailError, TuPaqueteClient  # noqa: E402
from env_file import load_dotenv  # noqa: E402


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

    try:
        for branch in client.list_branches()["data"]:
            inactive = "" if branch["active"] else "  inactive"
            print(f"{branch['slug']:<16} {branch['name']}  ({branch['timezone']}){inactive}  {branch['id']}")
        return 0
    except ProblemDetailError as err:
        print(f"API error {err.status} — {err.problem.get('title')}", file=sys.stderr)
        print(f"  detail:     {err.problem.get('detail')}", file=sys.stderr)
        print(f"  request_id: {err.problem.get('request_id', 'n/a')}", file=sys.stderr)
        return 1
    except Exception as err:  # noqa: BLE001 — CLI boundary
        print(f"Request failed: {err}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
