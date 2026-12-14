// The courier's branches from the command line (merchant keys only).
// A shipment names the branch it leaves from (or arrives at, for a pickup) by its slug or id.
//
//   cp .env.example .env        # then paste your credentials
//   node key-check/branches.mjs
//
// Exit codes: 0 = ok, 1 = usage/unexpected error.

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

try {
    const { data } = await client.listBranches();
    for (const branch of data) {
        console.log(`${branch.slug.padEnd(16)} ${branch.name}  (${branch.timezone})${branch.active ? "" : "  inactive"}  ${branch.id}`);
    }
} catch (error) {
    if (error instanceof ProblemDetailError) {
        console.error(`API error ${error.status} — ${error.problem.title}`);
        console.error(`  detail:     ${error.problem.detail}`);
        console.error(`  request_id: ${error.problem.request_id ?? "n/a"}`);
        process.exit(1);
    }
    console.error(`Request failed: ${error.message}`);
    process.exit(1);
}
