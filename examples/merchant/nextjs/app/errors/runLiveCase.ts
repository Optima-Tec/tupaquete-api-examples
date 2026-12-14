// "Probar": a live case's ordinary request(s) to this server's own Route Handlers, with a
// value the API refuses. The API log (app/api-log/) records each call as it goes out; this
// returns the ids of the calls made, so the popup shows exactly those.

import { getEntries } from "../api-log/store";
import type { LiveCase, LiveRequest } from "./types";

/** A cursor from the live routes list, replayed under another filter. */
async function replayCursor(): Promise<void> {
    const first = await fetch("/api/routes?limit=1").then((response) => response.json()).catch(() => null) as
        { meta?: { next_cursor?: string | null } } | null;
    const cursor = first?.meta?.next_cursor;
    if (cursor) await fetch(`/api/routes?limit=1&status=completed&cursor=${encodeURIComponent(cursor)}`);
}

async function send(request: LiveRequest): Promise<void> {
    if (request.method) {
        await fetch(request.url, { method: request.method, headers: { "content-type": "application/json" }, body: JSON.stringify(request.body) });
    } else {
        await fetch(request.url);
    }
}

export async function runLiveCase(live: LiveCase): Promise<number[]> {
    const before = getEntries()[0]?.id ?? 0;
    try {
        await (live === "cursor" ? replayCursor() : send(live));
    } catch {
        // The local server is not reachable: the popup shows whatever was logged, if anything.
    }
    return getEntries()
        .filter((entry) => entry.screen === "errors" && entry.id > before)
        .map((entry) => entry.id);
}
