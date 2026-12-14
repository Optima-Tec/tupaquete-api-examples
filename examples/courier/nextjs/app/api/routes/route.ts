// Route Handler — GET /api/routes?status=…&driver_id=…&created_from=…&created_to=…&cursor=…&limit=…
// → GET /v1/routes (courier keys, shipments:read), and POST /api/routes → POST /v1/routes
// (shipments:write).
//
// The browser's filters and cursor pass through; only the signature is added here, with the
// credentials from the server-side environment (lib/route-proxy.ts). The builder's body travels
// upstream as the browser built it, and the API's own status reaches the browser: 201 with the
// route created, or the refusal (409 stops_taken, 422 …) as its RFC 9457 problem.

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../lib/route-proxy";
import type { RouteFilters } from "../../../lib/tp-client";

const FILTERS = ["status", "driver_id", "created_from", "created_to", "cursor", "limit"] as const;

export async function GET(request: NextRequest): Promise<NextResponse> {
    const params = request.nextUrl.searchParams;
    const filters: RouteFilters = {};
    for (const name of FILTERS) {
        const value = params.get(name);
        if (value) filters[name] = value;
    }
    return forward(async (api) => ({ status: 200, body: await api.listRoutes(filters) }));
}

export async function POST(request: NextRequest): Promise<NextResponse> {
    const route = await readJsonObject(request);
    if (!route) return badRequest("Expected a JSON body with the driver and the stops");
    return forward(async (api) => {
        const { created, body } = await api.createRoute(route);
        return { status: created ? 201 : 200, body };
    });
}
