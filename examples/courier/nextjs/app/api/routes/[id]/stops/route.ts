// Route Handler — PUT /api/routes/{id}/stops → PUT /v1/routes/{id}/stops (courier keys, shipments:write).
//
// The browser's body — the version, the stops still to visit and the confirmations — travels upstream as
// it was built; the API judges the route, the stops and every confirmation against the key's branch,
// never this server. The answer is the route as GET /v1/routes/{id} reads it, plus `warnings`.

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../../../lib/route-proxy";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
    const { id } = await params;
    const body = await readJsonObject(request);
    if (!body || typeof body.version !== "number") return badRequest("Expected a JSON body with the route's version");
    return forward(async (api) => ({ status: 200, body: await api.setRouteStops(id, body) }));
}
