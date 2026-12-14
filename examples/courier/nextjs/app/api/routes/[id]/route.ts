// Route Handler — GET /api/routes/{id} → GET /v1/routes/{id}.
//
// One route with its stops in order, their shipments and — while it is active — the
// driver's last position. A route that is not the key's answers 404 and passes through.

import type { NextRequest, NextResponse } from "next/server";
import { forward } from "../../../../lib/route-proxy";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
    const { id } = await params;
    return forward(async (api) => ({ status: 200, body: await api.getRoute(id) }));
}
