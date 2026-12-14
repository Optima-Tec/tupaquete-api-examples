// Route Handler — POST /api/customers/{id}/addresses → POST /v1/customers/{id}/addresses.
//
// The form's fields travel upstream and nothing else — the record's directory is checked
// by the API against the key. The API's own status reaches the browser: 201 for a new
// address, 200 when the record already had one at that point (5 decimals).

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../../../lib/route-proxy";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
    const { id } = await params;
    const fields = await readJsonObject(request);
    const location = fields?.location as { lat?: unknown; lng?: unknown } | undefined;
    const lat = location?.lat;
    const lng = location?.lng;
    // Numbers or nothing: a missing coordinate must never travel as 0 — (0, lng) is a real point.
    if (!fields || typeof lat !== "number" || typeof lng !== "number") {
        return badRequest("Expected a JSON body with address_text and location { lat, lng } as numbers");
    }
    return forward(async (api) => {
        const { created, body } = await api.addCustomerAddress(id, {
            addressText: typeof fields.address_text === "string" ? fields.address_text : "",
            addressDetail: typeof fields.address_detail === "string" ? fields.address_detail : undefined,
            lat,
            lng,
            isDefault: fields.is_default === true,
        });
        return { status: created ? 201 : 200, body };
    });
}
