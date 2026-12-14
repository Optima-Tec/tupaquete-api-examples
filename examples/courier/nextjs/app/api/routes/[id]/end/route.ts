// Route Handler — PUT /api/routes/{id}/end → PUT /v1/routes/{id}/end (courier keys, shipments:write).
//
// The browser's body — the version, the end and the confirmation — travels upstream as it was built;
// the API judges the route and the end against the key's branch, never this server. The answer is the
// route as GET /v1/routes/{id} reads it, plus `warnings`: read them to know whether the end was applied.

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../../../lib/route-proxy";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
    const { id } = await params;
    const body = await readJsonObject(request);
    if (!body || typeof body.version !== "number") return badRequest("Expected a JSON body with the route's version");
    return forward(async (api) => ({ status: 200, body: await api.setRouteEnd(id, body) }));
}
