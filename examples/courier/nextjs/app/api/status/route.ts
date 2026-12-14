// Reports whether the server-side credentials are configured, so the UI can greet a
// fresh download with setup instructions, and which demos this server implements —
// the directory lights "New customer" and "Add address" only when it can forward them, the
// "Rutas" entry shows only on a server that forwards GET /v1/routes (a courier key), «Aprobar
// ruta» only where the three route-building calls are forwarded (routes:build), «Cambiar
// conductor» only where PUT /v1/routes/{id}/driver is (routes:driver), the route's detail is an
// editor only where PUT /v1/routes/{id}/stops and /end are (routes:edit), and the
// "Nuevo envío" wizard only where POST /v1/shipments is forwarded (shipments:create).
// «Envíos» shows where GET /v1/shipments is forwarded (shipments), and its print button where
// the label is (shipments:label).

import { NextResponse } from "next/server";

export function GET(): NextResponse {
    return NextResponse.json({
        configured: Boolean(process.env.TP_KEY_ID && process.env.TP_SIGNING_SECRET),
        demos: ["track", "customers", "customers:create", "customers:addresses:create", "customers:addresses:update", "shipments:create", "shipments", "shipments:label", "routes", "routes:build", "routes:driver", "routes:edit", "drivers"],
    });
}
