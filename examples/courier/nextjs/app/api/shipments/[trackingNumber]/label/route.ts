// Route Handler — GET /api/shipments/{tracking_number}/label?format=json|html
// → GET /v1/shipments/{tracking_number}/label (shipments:read and customers:read).
//
// format=json (the default): the data to lay out your own label — the shipment, the QR's
// content and SVG, the courier and the support phone — as JSON. format=html: the courier's
// printable receipt (80 mm thermal), passed to the browser as the HTML document it is. A
// shipment out of the key's reach is a 404 problem+json either way (lib/route-proxy.ts).

import type { NextRequest, NextResponse } from "next/server";
import { forward, forwardHtml } from "../../../../../lib/route-proxy";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ trackingNumber: string }> },
): Promise<NextResponse> {
    const { trackingNumber } = await params;
    if (request.nextUrl.searchParams.get("format") === "html") {
        return forwardHtml((api) => api.getShipmentLabelHtml(trackingNumber));
    }
    return forward(async (api) => ({ status: 200, body: await api.getShipmentLabel(trackingNumber) }));
}
