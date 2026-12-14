// Route Handler — GET /api/drivers → GET /v1/drivers (courier keys, shipments:read).
//
// The routes screen's driver filter and each driver's vehicle, active first then by name.

import type { NextResponse } from "next/server";
import { forward } from "../../../lib/route-proxy";

export async function GET(): Promise<NextResponse> {
    return forward(async (api) => ({ status: 200, body: await api.listDrivers() }));
}
