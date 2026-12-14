// Reports whether the server-side credentials are configured, so the UI can greet a
// fresh download with setup instructions, and which demos this server implements —
// the directory lights "New customer" and "Add address" only when it can forward them, the
// "Nuevo envío" entry shows on a server that forwards GET /v1/branches (a merchant key) or
// POST /v1/shipments, and "Crear Envío" is live only where shipments:create is listed.
// «Envíos» shows where GET /v1/shipments is forwarded (shipments), and its print button where
// the label is (shipments:label).

import { NextResponse } from "next/server";

export function GET(): NextResponse {
    return NextResponse.json({
        configured: Boolean(process.env.TP_KEY_ID && process.env.TP_SIGNING_SECRET),
        demos: ["track", "customers", "customers:create", "customers:addresses:create", "customers:addresses:update", "shipments:create", "shipments", "shipments:label", "branches"],
        // This merchant's name (TP_MERCHANT_NAME), for the viewer's title. Optional.
        merchant: process.env.TP_MERCHANT_NAME || null,
    });
}
