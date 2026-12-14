"""The example's tiny .env loader, shared by the server and the key-check scripts.

Real environment variables take precedence over the file. Your integration probably has its own
way to load settings; this is only what the example needs to run with a downloaded .env.
"""

import os


def load_dotenv(path):
    """Tiny .env loader — real environment variables take precedence."""
    if not os.path.isfile(path):
        return
    with open(path, encoding="utf-8") as env_file:
        for line in env_file:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, _, value = line.partition("=")
            os.environ.setdefault(name.strip(), value.strip())
