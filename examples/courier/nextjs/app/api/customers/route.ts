// Route Handlers — the customers directory.
//
//   GET  /api/customers?q=…&phone=…&sort=…&cursor=…&limit=…  → GET  /v1/customers
//   POST /api/customers { name, phone, email? }               → POST /v1/customers
//
// The browser's filters and form fields pass through; only the signature is added here,
// with the credentials from the server-side environment (lib/route-proxy.ts).

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../lib/route-proxy";
import type { CustomerFilters } from "../../../lib/tp-client";

const FILTERS = ["q", "phone", "sort", "cursor", "limit", "include_inactive_addresses"] as const;

export async function GET(request: NextRequest): Promise<NextResponse> {
    const params = request.nextUrl.searchParams;
    const filters: CustomerFilters = {};
    for (const name of FILTERS) {
        const value = params.get(name);
        if (value) filters[name] = value;
    }
    return forward(async (api) => ({ status: 200, body: await api.listCustomers(filters) }));
}

/**
 * Only the fields of the form travel upstream — never a merchant or a tenant from the
 * browser: the directory comes from the key. The API answers 201, or 409 with
 * `existing_id` when that name already exists on that number; both reach the browser.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
    const fields = await readJsonObject(request);
    if (!fields) return badRequest("Expected a JSON body with name and phone");
    return forward(async (api) => ({
        status: 201,
        body: await api.createCustomer({
            name: typeof fields.name === "string" ? fields.name : "",
            phone: typeof fields.phone === "string" ? fields.phone : "",
            email: typeof fields.email === "string" ? fields.email : undefined,
        }),
    }));
}
