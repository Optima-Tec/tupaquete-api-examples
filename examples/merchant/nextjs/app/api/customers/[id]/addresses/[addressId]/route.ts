// Route Handler — PATCH /api/customers/{id}/addresses/{addressId} → PATCH /v1/customers/{id}/addresses/{addressId}.
//
// One change per request — { is_default: true }, { active: false } or { active: true } — and
// the API's own answer reaches the browser: 200 with the address, 409 when the change is
// refused (switching off the default, making a switched-off address the default), 404 when
// the address is not one of the record's.

import type { NextRequest, NextResponse } from "next/server";
import { badRequest, forward, readJsonObject } from "../../../../../../lib/route-proxy";

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; addressId: string }> },
): Promise<NextResponse> {
    const { id, addressId } = await params;
    const fields = await readJsonObject(request);
    const oneChange = fields !== null && ((fields.is_default === true) !== (typeof fields.active === "boolean"));
    if (!fields || !oneChange) {
        return badRequest("Expected a JSON body with exactly one change: is_default true, active false, or active true");
    }
    return forward(async (api) => ({
        status: 200,
        body: await api.updateCustomerAddress(id, addressId, {
            isDefault: fields.is_default === true,
            active: typeof fields.active === "boolean" ? fields.active : undefined,
        }),
    }));
}
