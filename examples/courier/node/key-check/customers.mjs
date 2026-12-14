// Your end customers from the command line: list, search, read one — and write.
//
//   cp .env.example .env        # then paste your credentials
//   node key-check/customers.mjs                    # the directory, A to Z (first page)
//   node key-check/customers.mjs ana                # name or phone containing "ana"
//   node key-check/customers.mjs +50688881234       # every record on that exact number
//   node key-check/customers.mjs --id <uuid>        # one record with its addresses
//       #   --inactive           list the switched-off addresses too
//   node key-check/customers.mjs --all              # follow the cursor to the end
//
//   node key-check/customers.mjs --create "Ana Rojas" "8888 1234"
//       # a new record, or the one already on file (409): prints its id either way
//       #   --email <address>    optional
//       #   --merchant <uuid>    courier keys only: create it for one of your merchants
//       #                        (a merchant key's directory comes from the key itself)
//   node key-check/customers.mjs --add-address <uuid> "Casa, Escazú" 9.918 -84.135
//       # an address at that point (lat lng), or the one the record already has there (200)
//       #   --detail "Portón negro"   optional directions for the courier
//       #   --default                 make it the record's default (the first one always is)
//   node key-check/customers.mjs --set-default <customer-uuid> <address-uuid>   # make it the default
//   node key-check/customers.mjs --deactivate  <customer-uuid> <address-uuid>   # switch it off (not the default: 409)
//   node key-check/customers.mjs --reactivate  <customer-uuid> <address-uuid>   # switch it back on
//
// Exit codes: 0 = ok (a write that created, or found it already on file),
// 1 = usage/unexpected error, 4 = record not found.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TuPaqueteClient, ProblemDetailError } from "../tp-client.mjs";

// This example's country. The API never assumes one: `phone` must be E.164 as
// stored, so the conversion of what the operator types happens HERE.
const DEFAULT_COUNTRY = "506";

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

/** What the operator typed as a phone → E.164 with this example's country; null when it is not a phone. */
function toE164(text) {
    const digits = text.replace(/\D/g, "");
    if (!/^[\s\d+().-]+$/.test(text) || digits.length < 7) return null;
    const hasCountry = text.startsWith("+") || (digits.length > 8 && digits.startsWith(DEFAULT_COUNTRY));
    return hasCountry ? `+${digits}` : `+${DEFAULT_COUNTRY}${digits}`;
}

/** A full phone → exact `phone`; anything else → substring `q`. */
function filtersFor(text) {
    const phone = toE164(text);
    return phone ? { phone } : { q: text };
}

/** A coordinate as typed → a number; null when it is not one ("", "9,9", "north"). */
function coordinate(text) {
    const value = Number(text);
    return text?.trim() && Number.isFinite(value) ? value : null;
}

/** Take `--name value` out of `args`; undefined when it is not there. */
function takeOption(args, name) {
    const at = args.indexOf(name);
    return at === -1 ? undefined : args.splice(at, 2)[1];
}

/** Take a bare `--flag` out of `args`; true when it was there. */
function takeFlag(args, name) {
    const at = args.indexOf(name);
    if (at !== -1) args.splice(at, 1);
    return at !== -1;
}

function usage(line) {
    console.error(`Usage: node key-check/customers.mjs ${line}`);
    return 1;
}

const pad = (value, width) => String(value ?? "-").padEnd(width);
function formatRecord(record) {
    const counts = `recibe ${record.shipments.received}${record.shipments.sent > 0 ? ` · envía ${record.shipments.sent}` : ""}`;
    const merchant = record.merchant ? record.merchant.name : "walk-in";
    const where = record.addresses.find((a) => a.is_default)?.address_text ?? "(no default address)";
    return `${pad(record.name, 28)} ${pad(record.phone, 15)} ${pad(counts, 24)} ${pad(merchant, 18)} ${where}`;
}

function describeAddress(address) {
    const flag = `${address.is_default ? " [default]" : ""}${address.active === false ? " [off]" : ""}`;
    const where = address.location ? ` (${address.location.lat}, ${address.location.lng})` : " (no location)";
    const district = address.district ? ` — ${address.district.name}, ${address.district.canton}` : "";
    const detail = address.address_detail ? ` — ${address.address_detail}` : "";
    return `${address.address_text}${flag}${detail}${district}${where}`;
}

/** One result line of a write: `created` or `existing`, then the id — easy to read back in a shell. */
function writeLine(created, id, text) {
    return `${created ? "created " : "existing"}  ${id}  ${text}`;
}

async function listCommand(args, follow) {
    const filters = args.length ? filtersFor(args.join(" ")) : {};
    let cursor;
    let hasMore;
    do {
        const page = await client.listCustomers({ ...filters, sort: "name", limit: 50, cursor });
        for (const record of page.data) console.log(formatRecord(record));
        cursor = page.meta.next_cursor ?? undefined;
        hasMore = Boolean(page.meta.has_more);
    } while (follow && hasMore);
    if (cursor && !follow) console.error("… more records: run again with --all");
    return 0;
}

async function showCommand(args) {
    const includeInactive = takeFlag(args, "--inactive");
    const [id] = args;
    if (!id) return usage("--id <uuid> [--inactive]");
    const { data } = await client.getCustomer(id, { includeInactive });
    console.log(formatRecord(data));
    for (const address of data.addresses) console.log(`  - ${describeAddress(address)}`);
    return 0;
}

async function createCommand(args) {
    const email = takeOption(args, "--email");
    const merchantId = takeOption(args, "--merchant");
    const [name, typedPhone] = args;
    const phone = typedPhone ? toE164(typedPhone) : null;
    if (!name || !phone) return usage('--create "<name>" <phone> [--email <address>] [--merchant <uuid>]');
    try {
        const { data } = await client.createCustomer({ name, phone, email, merchantId });
        console.log(writeLine(true, data.id, `${data.name}  ${data.phone}`));
    } catch (error) {
        // That name is already on that number: the record is on file, so reuse it instead
        // of creating a second one. This is also what makes a retry after a timeout safe.
        if (!(error instanceof ProblemDetailError) || error.status !== 409) throw error;
        console.log(writeLine(false, error.problem.existing_id, `${name}  ${phone}`));
        console.error("409: that name is already on that number, so this is the record on file.");
    }
    return 0;
}

async function addAddressCommand(args) {
    const addressDetail = takeOption(args, "--detail");
    const isDefault = takeFlag(args, "--default");
    const [customerId, addressText] = args;
    const lat = coordinate(args[2]);
    const lng = coordinate(args[3]);
    if (!customerId || !addressText || lat === null || lng === null) {
        return usage('--add-address <uuid> "<address>" <lat> <lng> [--detail "<directions>"] [--default]');
    }
    // The API does not geocode: the point comes from your side (a map pin, your own geocoder).
    const { created, data } = await client.addCustomerAddress(customerId, { addressText, addressDetail, lat, lng, isDefault });
    console.log(writeLine(created, data.id, describeAddress(data)));
    if (!created) console.error("200: the record already had an address at this point; it comes back as stored, text unchanged.");
    return 0;
}

/** One change of an address — the API answers the address as it is after the change. */
async function changeAddressCommand(args, change, line) {
    const [customerId, addressId] = args;
    if (!customerId || !addressId) return usage(`${line} <customer-uuid> <address-uuid>`);
    const { data } = await client.updateCustomerAddress(customerId, addressId, change);
    console.log(`updated   ${data.id}  ${describeAddress(data)}`);
    return 0;
}

const COMMANDS = {
    "--id": showCommand,
    "--create": createCommand,
    "--add-address": addAddressCommand,
    "--set-default": (args) => changeAddressCommand(args, { isDefault: true }, "--set-default"),
    "--deactivate": (args) => changeAddressCommand(args, { active: false }, "--deactivate"),
    "--reactivate": (args) => changeAddressCommand(args, { active: true }, "--reactivate"),
};

const args = process.argv.slice(2);
const follow = takeFlag(args, "--all");
try {
    const command = COMMANDS[args[0]];
    process.exitCode = command ? await command(args.slice(1)) : await listCommand(args, follow);
} catch (error) {
    if (error instanceof ProblemDetailError) {
        console.error(`API error ${error.status} — ${error.problem.title}`);
        console.error(`  detail:     ${error.problem.detail}`);
        // A 422 names each refused field.
        for (const { field, message } of error.problem.errors ?? []) console.error(`  ${field}: ${message}`);
        console.error(`  request_id: ${error.problem.request_id ?? "n/a"}`);
        process.exitCode = error.status === 404 ? 4 : 1;
    } else {
        console.error(`Request failed: ${error.message}`);
        process.exitCode = 1;
    }
}
