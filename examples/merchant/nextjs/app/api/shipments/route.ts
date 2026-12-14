// Route Handlers — your shipments.
//
//   GET  /api/shipments?status=…&created_from=…&created_to=…&q=…&cursor=…&limit=…  → GET  /v1/shipments
//   POST /api/shipments { … }                                                       → POST /v1/shipments
//
// The list's filters and cursor pass through; only the signature is added here, with the
// credentials from the server-side environment (lib/route-proxy.ts).
//
// The wizard's body travels upstream as the browser built it — the API decides the merchant
// and the branch from the key, never from this server. The API's own status reaches the
// browser: 201 with the tracking number, or the refusal (409 on a repeated order_ref, with the
// shipment already created) as its RFC 9457 problem.

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../lib/route-proxy";
import type { ShipmentFilters } from "../../../lib/tp-client";

const FILTERS = ["status", "created_from", "created_to", "q", "cursor", "limit"] as const;

export async function GET(request: NextRequest): Promise<NextResponse> {
    const params = request.nextUrl.searchParams;
    const filters: ShipmentFilters = {};
    for (const name of FILTERS) {
        const value = params.get(name);
        if (value) filters[name] = value;
    }
    return forward(async (api) => ({ status: 200, body: await api.listShipments(filters) }));
}

export async function POST(request: NextRequest): Promise<NextResponse> {
    const shipment = await readJsonObject(request);
    if (!shipment) return badRequest("Expected a JSON body with the shipment");
    return forward(async (api) => {
        const { created, body } = await api.createShipment(shipment);
        return { status: created ? 201 : 200, body };
    });
}
