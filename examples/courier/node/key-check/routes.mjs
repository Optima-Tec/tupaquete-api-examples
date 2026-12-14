// Your routes and drivers from the command line (courier keys, shipments:read).
//
//   cp .env.example .env        # then paste your credentials
//   node key-check/routes.mjs                          # the live routes (assigned, active), newest first
//   node key-check/routes.mjs --status completed,cancelled
//   node key-check/routes.mjs --driver <driver-uuid>   # one driver's routes (ids from --drivers)
//   node key-check/routes.mjs --all                    # follow the cursor to the end
//   node key-check/routes.mjs <route-uuid>             # one route: stops in order, actions, driver's position
//   node key-check/routes.mjs --drivers                # your drivers, active first
//
// Exit codes: 0 = ok, 1 = usage/unexpected error, 4 = route not found.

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

if (!process.env.TP_KEY_ID || !process.env.TP_SIGNING_SECRET) {
    console.error("Missing credentials: copy .env.example to .env, paste your key id and signing secret (admin panel → Integrations), then run again.");
    process.exit(1);
}

const client = new TuPaqueteClient({
    keyId: process.env.TP_KEY_ID,
    signingSecret: process.env.TP_SIGNING_SECRET,
    baseUrl: process.env.TP_BASE_URL || undefined,
});

const args = process.argv.slice(2);
const option = (name) => {
    const at = args.indexOf(name);
    return at === -1 ? undefined : args[at + 1];
};

async function printRoutes() {
    const filters = { status: option("--status"), driverId: option("--driver") };
    let cursor;
    do {
        // A cursor only works under the filters it was issued with: send the same ones every page.
        const page = await client.listRoutes({ ...filters, cursor });
        for (const route of page.data) {
            const driver = route.driver ? route.driver.name : "(no driver)";
            console.log(`${route.id}  [${route.status}]  ${driver}  ${route.stops_done}/${route.stops_total} stops  created ${route.created_at}`);
        }
        cursor = args.includes("--all") && page.meta.has_more ? page.meta.next_cursor : undefined;
    } while (cursor);
}

function formatStop(stop) {
    const label = stop.return_to_base ? "return to branch" : `#${stop.sequence}`;
    const flags = [stop.is_current ? "current" : "", stop.pod_required ? "POD" : "", stop.pin_required ? "PIN" : ""].filter(Boolean);
    const lines = [`  ${label} [${stop.status}] ${stop.address_text}${flags.length ? `  (${flags.join(", ")})` : ""}`];
    for (const action of stop.actions) {
        const when = action.completed_at ?? (action.failure_reason ? `failed: ${action.failure_reason}` : "pending");
        lines.push(`      ${action.type} ${action.tracking_number ?? "—"} [${action.status}] ${when}`);
    }
    return lines.join("\n");
}

async function printRoute(id) {
    const { data } = await client.getRoute(id);
    console.log(`Route ${data.id} [${data.status}]${data.paused_at ? ` paused (${data.pause_reason}) since ${data.paused_at}` : ""}`);
    console.log(`  driver:  ${data.driver ? data.driver.name : "(none)"}`);
    console.log(`  created: ${data.created_at}   started: ${data.started_at ?? "—"}   completed: ${data.completed_at ?? "—"}`);
    // The position comes only while the route is active; freshness is the admin's live-map cut.
    if (data.position) {
        const p = data.position;
        console.log(`  position: ${p.lat}, ${p.lng}  ${p.freshness} (recorded ${p.recorded_at})`);
    }
    console.log("Stops:");
    data.stops.forEach((stop) => console.log(formatStop(stop)));
}

async function printDrivers() {
    const { data } = await client.listDrivers();
    for (const driver of data) {
        console.log(`${driver.id}  ${driver.name}  ${driver.vehicle_type}${driver.active ? "" : "  (inactive)"}`);
    }
}

try {
    if (args.includes("--drivers")) await printDrivers();
    else if (args[0] && !args[0].startsWith("--")) await printRoute(args[0]);
    else await printRoutes();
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
