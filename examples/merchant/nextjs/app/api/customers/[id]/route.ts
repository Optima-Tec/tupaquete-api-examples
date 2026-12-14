// Route Handler — GET /api/customers/{id} → GET /v1/customers/{id}.
//
// One record with its active addresses and shipment counts; outside the key's scope,
// or absorbed by a merge, the API answers 404 and it passes through as it is.

import type { NextRequest, NextResponse } from "next/server";
import { forward } from "../../../../lib/route-proxy";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
    const { id } = await params;
    // The switched-off addresses travel only when asked for.
    const includeInactive = request.nextUrl.searchParams.get("include_inactive_addresses") === "true";
    return forward(async (api) => ({ status: 200, body: await api.getCustomer(id, includeInactive) }));
}
