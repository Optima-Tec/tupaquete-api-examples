// Route Handler — PUT /api/routes/{id}/driver → PUT /v1/routes/{id}/driver (courier keys, shipments:write).
//
// Only the driver id travels upstream; the API judges the route and the driver against the
// key's branch, never this server. The answer is the route as GET /v1/routes/{id} reads it.

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../../../lib/route-proxy";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
    const { id } = await params;
    const body = await readJsonObject(request);
    if (!body || typeof body.driver_id !== "string") return badRequest("Expected a JSON body with driver_id");
    const driverId = body.driver_id;
    return forward(async (api) => ({ status: 200, body: await api.changeRouteDriver(id, driverId) }));
}
