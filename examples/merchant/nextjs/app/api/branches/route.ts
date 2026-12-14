// Route Handler — GET /api/branches → GET /v1/branches (merchant keys only).
//
// The courier's branches, active first then by name: the "Nuevo envío" wizard names the one
// a shipment leaves from (or arrives at, for a pickup) by its slug.

import type { NextResponse } from "next/server";
import { forward } from "../../../lib/route-proxy";

export async function GET(): Promise<NextResponse> {
    return forward(async (api) => ({ status: 200, body: await api.listBranches() }));
}
