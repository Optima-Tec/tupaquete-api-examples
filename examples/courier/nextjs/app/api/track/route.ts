// Route Handler — GET /api/track?ref=… → GET /v1/track/{identifier}.
//
// The browser calls this handler; it signs the upstream request with the credentials
// from .env (server-side environment) and passes the JSON response through with the
// same status code (lib/route-proxy.ts).

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward } from "../../../lib/route-proxy";

export async function GET(request: NextRequest): Promise<NextResponse> {
    const reference = request.nextUrl.searchParams.get("ref");
    if (!reference) return badRequest("Missing ?ref= parameter");
    return forward(async (api) => ({ status: 200, body: await api.track(reference) }));
}
