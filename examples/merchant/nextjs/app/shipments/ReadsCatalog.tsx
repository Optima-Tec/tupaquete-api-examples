// The reference of GET /v1/shipments and GET /v1/shipments/{tracking_number}/label (courier and
// merchant keys), for the "Endpoints" page: parameters and the answers each one gives, with real
// payloads. The live reference is /v1/docs.

import { type CatalogLabels, Endpoint, type Param, Status } from "../directory/CustomersCatalog";
import { CATALOG } from "../directory/strings";
import type { Lang } from "../directory/types";
import { SHIPMENT_READS_CATALOG } from "./strings";

const SAMPLE_LIST = `{
  "data": [
    { "tracking_number": "TP-20260928-K7MCW8", "order_ref": "PEDIDO-1042", "external_ref": null,
      "type": "delivery", "origin": "merchant", "service_type": "branch_to_customer", "status": "in_transit", "priority": "high",
      "recipient": { "name": "Luis Mora", "phone": "+50688882222", "address_text": "Escazú, 200 m oeste de la iglesia",
                     "address_detail": "Casa blanca, portón negro", "location": { "lat": 9.9187, "lng": -84.1397 },
                     "customer_id": "1d1381a3-4ac0-4352-8ca6-e4aa3e6f44a6", "address_id": "dca63b28-00f6-48f9-96bf-2368c5a14762" },
      "window_start": null, "window_end": null, "notes": "Llamar antes de llegar", "pod_required": true, "pin_required": true,
      "package": { "weight_g": 1200, "length_cm": 30, "width_cm": 20, "height_cm": 10, "declared_value_cents": 2500000 },
      "category": null, "sla_due_at": null, "sla_breached_at": null,
      "branch_id": "3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b", "merchant_id": "bbbbbbbb-0000-4000-8000-0000000000a1",
      "created_at": "2026-09-28T15:20:04.118402+00:00", "updated_at": "2026-09-28T16:02:11.482913+00:00" }
  ],
  "meta": { "request_id": "6c0f3a9e-2b71-4d85-a1c4-7e9b0d2f5a13", "count": 1, "has_more": false, "next_cursor": null }
}`;

const SAMPLE_LABEL = `{
  "data": {
    "shipment": { "tracking_number": "TP-20260928-K7MCW8", "order_ref": "PEDIDO-1042", "type": "delivery", "status": "in_transit",
                  "recipient": { "name": "Luis Mora", "phone": "+50688882222", "address_text": "Escazú, 200 m oeste de la iglesia", "…": "…" }, "…": "…" },
    "qr": { "content": "https://track.tupaquete.net/TP-20260928-K7MCW8", "svg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" …>" },
    "courier_name": "Mensajería Pura Vida",
    "support_phone": "+50688881111"
  },
  "meta": { "request_id": "2f7d8e91-0c3a-4b56-9e1d-5a6b7c8d9e0f" }
}`;

const SAMPLE_404 = `{
  "type": "https://api.tupaquete.net/errors/not_found",
  "status": 404,
  "title": "Not Found",
  "detail": "Shipment not found",
  "instance": "/v1/shipments/TP-20260928-ZZZZZZ/label",
  "request_id": "0b3b1845-8429-43aa-84f7-dc9eac224c1f"
}`;

export function ShipmentReadsCatalog({ lang, labels }: { lang: Lang; labels: CatalogLabels }) {
    const c = SHIPMENT_READS_CATALOG[lang];
    const optional = CATALOG[lang].optional;
    const listParams: Param[] = [
        ["status", "query", "string", false, c.paramShipmentStatus],
        ["created_from", "query", "ISO 8601", false, c.paramCreatedFrom],
        ["created_to", "query", "ISO 8601", false, c.paramCreatedTo],
        ["q", "query", "string", false, c.paramShipmentQ],
        ["cursor", "query", "string", false, c.paramCursorRoutes],
        ["limit", "query", "1–100", false, c.paramLimitShipments],
    ];
    const labelParams: Param[] = [
        ["tracking_number", "path", "string", true, c.paramTrackingNumber],
        ["format", "query", "json | html", false, c.paramLabelFormat],
    ];
    const forbidden = (
        <Status code={403} color="--error" label={c.resp403Shipments}>
            <p className="api-lead" style={{ margin: 0 }}>{c.resp403ShipmentsText}</p>
        </Status>
    );
    return (
        <>
            <Endpoint method="GET" path="/v1/shipments" name={c.shipmentsListApiName} lead={c.shipmentsListApiDesc}
                labels={labels} optional={optional} params={listParams}>
                <Status code={200} color="--success" label={c.resp200Shipments}><pre>{SAMPLE_LIST}</pre></Status>
                {forbidden}
            </Endpoint>
            <Endpoint method="GET" path="/v1/shipments/{tracking_number}/label" name={c.shipmentLabelApiName} lead={c.shipmentLabelApiDesc}
                labels={labels} optional={optional} params={labelParams}>
                <Status code={200} color="--success" label={c.resp200Label}><pre>{SAMPLE_LABEL}</pre></Status>
                <Status code={404} color="--pending" label={c.resp404Label}><pre>{SAMPLE_404}</pre></Status>
                {forbidden}
            </Endpoint>
        </>
    );
}
