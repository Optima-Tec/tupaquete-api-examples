// Route Handler — GET /api/routes/available-stops?q=…&planned=…&cursor=…&limit=… → GET /v1/routes/available-stops
// (courier keys, shipments:read and customers:read).
//
// The stops «Aprobar ruta» offers: the search, the planned stops and the cursor pass through; only the signature
// is added here (lib/route-proxy.ts). A static segment: it wins over app/api/routes/[id].

import type { NextRequest, NextResponse } from "next/server";
import { forward } from "../../../../lib/route-proxy";
import type { AvailableStopFilters } from "../../../../lib/tp-client";

const FILTERS = ["q", "planned", "cursor", "limit"] as const;

export async function GET(request: NextRequest): Promise<NextResponse> {
    const params = request.nextUrl.searchParams;
    const filters: AvailableStopFilters = {};
    for (const name of FILTERS) {
        const value = params.get(name);
        if (value) filters[name] = value;
    }
    return forward(async (api) => ({ status: 200, body: await api.listAvailableStops(filters) }));
}
