// Track a shipment from the command line.
//
//   cp .env.example .env        # then paste your credentials
//   node key-check/track.mjs YOUR-REFERENCE
//
// Exit codes: 0 = found, 1 = usage/unexpected error, 4 = reference not found.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TuPaqueteClient, ProblemDetailError } from "../tp-client.mjs";

// Tiny .env loader — real environment variables take precedence.
const envPath = join(dirname(fileURLToPath(import.meta.url)), "..", ".env");
if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf8").split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
        const [name, ...rest] = trimmed.split("=");
        process.env[name.trim()] ??= rest.join("=").trim();
    }
}

const reference = process.argv[2];
if (!reference) {
    console.error("Usage: node key-check/track.mjs <external-reference>");
    process.exit(1);
}

if (!process.env.TP_KEY_ID || !process.env.TP_SIGNING_SECRET) {
    console.error("Missing credentials: copy .env.example to .env, paste your key id and signing secret (admin panel → Integrations), then run again.");
    process.exit(1);
}

const client = new TuPaqueteClient({
    keyId: process.env.TP_KEY_ID,
    signingSecret: process.env.TP_SIGNING_SECRET,
    baseUrl: process.env.TP_BASE_URL || undefined,
});

function formatStop(stop, index) {
    const when = stop.completed_at ?? "pending";
    const window = stop.window_start
        ? ` (window ${stop.window_start} → ${stop.window_end})`
        : "";
    const failure = stop.failure_reason ? ` — reason: ${stop.failure_reason}` : "";
    return `  ${index + 1}. [${stop.status}] ${stop.type} @ ${stop.address_text}` +
        ` — ${when}${window}${failure}`;
}

try {
    const { data } = await client.track(reference);
    console.log(`Shipment ${data.external_ref}`);
    if (data.tracking_number) console.log(`  tracking: ${data.tracking_number}`);
    console.log(`  status:   ${data.status}`);
    console.log(`  service:  ${data.service_type}   priority: ${data.priority}`);
    console.log(`  created:  ${data.created_at}   updated: ${data.updated_at}`);
    console.log("Timeline:");
    data.stops.forEach((stop, index) => console.log(formatStop(stop, index)));
} catch (error) {
    if (error instanceof ProblemDetailError) {
        console.error(`API error ${error.status} — ${error.problem.title}`);
        console.error(`  detail:     ${error.problem.detail}`);
        console.error(`  request_id: ${error.problem.request_id ?? "n/a"}`);
        process.exit(error.status === 404 ? 4 : 1);
    }
    console.error(`Request failed: ${error.message}`);
    process.exit(1);
}
