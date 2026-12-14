// Route Handler — POST /api/routes/preview → POST /v1/routes/preview (courier keys, shipments:write).
//
// The builder's body — the driver, the stop ids and how the route ends — travels upstream as
// the browser built it; the API judges every stop against the key's branch, never this server.
// Nothing is saved: the answer is the optimizer's order with the whole drive's distance and time.

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../../lib/route-proxy";

export async function POST(request: NextRequest): Promise<NextResponse> {
    const body = await readJsonObject(request);
    if (!body) return badRequest("Expected a JSON body with the driver and the stops");
    return forward(async (api) => ({ status: 200, body: await api.previewRoute(body) }));
}
