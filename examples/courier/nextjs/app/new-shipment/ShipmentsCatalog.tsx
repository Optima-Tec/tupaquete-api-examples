// The reference of POST /v1/shipments (courier and merchant keys), for the "Endpoints" page:
// what it answers, with real payloads — followed by the two reads of a shipment (GET
// /v1/shipments and its label, app/shipments/ReadsCatalog.tsx). The live reference is /v1/docs.

import { type CatalogLabels, Endpoint, type Param, Status } from "../directory/CustomersCatalog";
import { CATALOG } from "../directory/strings";
import type { Lang } from "../directory/types";
import { ShipmentReadsCatalog } from "../shipments/ReadsCatalog";
import { SHIPMENTS_CATALOG, type ShipmentsCatalogStrings } from "./strings";

const SAMPLE_201 = `{
  "data": {
    "tracking_number": "TP-20260928-K7MCW8", "order_ref": "PEDIDO-1042", "external_ref": null,
    "type": "delivery", "status": "assigned", "branch_id": "3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b",
    "merchant_id": "bbbbbbbb-0000-4000-8000-0000000000a1",
    "recipient": { "customer_id": "1d1381a3-4ac0-4352-8ca6-e4aa3e6f44a6", "address_id": "dca63b28-00f6-48f9-96bf-2368c5a14762" },
    "warnings": []
  },
  "meta": { "request_id": "6c0f3a9e-2b71-4d85-a1c4-7e9b0d2f5a13" }
}`;

const SAMPLE_409 = `{
  "type": "https://api.tupaquete.net/errors/order_ref_conflict",
  "status": 409,
  "title": "Conflict",
  "detail": "A shipment was already created for this order_ref",
  "tracking_number": "TP-20260928-K7MCW8",
  "instance": "/v1/shipments",
  "request_id": "0b3b1845-8429-43aa-84f7-dc9eac224c1f"
}`;

const SAMPLE_422 = `{
  "type": "https://api.tupaquete.net/errors/validation-error",
  "status": 422,
  "title": "Validation Error",
  "detail": "Request validation failed",
  "request_id": "0b3b1845-8429-43aa-84f7-dc9eac224c1f",
  "errors": [ { "field": "order_ref", "message": "order_ref is required" } ]
}`;

/** The body of POST /v1/shipments, field by field. */
function shipmentParams(c: ShipmentsCatalogStrings): readonly Param[] {
    return [
        ["type", "body", "string", true, c.paramShipType],
        ["origin", "body", "string", false, c.paramShipOrigin],
        ["recipient", "body", "object", false, c.paramShipRecipient],
        ["sender", "body", "object", false, c.paramShipSender],
        ["order_ref", "body", "string", true, c.paramShipOrderRef],
        ["branch", "body", "string", false, c.paramShipBranch],
        ["merchant_id", "body", "uuid", false, c.paramShipMerchant],
        ["external_ref", "body", "string", false, c.paramShipExternalRef],
        ["category", "body", "string", false, c.paramShipCategory],
        ["promised_date", "body", "date", false, c.paramShipPromised],
        ["payment", "body", "object", false, c.paramShipPayment],
        ["pod_required", "body", "boolean", false, c.paramShipPod],
        ["pin_required", "body", "boolean", false, c.paramShipPin],
        ["notes", "body", "string", false, c.paramShipNotes],
        ["priority", "body", "string", false, c.paramShipPriority],
        ["package", "body", "object", false, c.paramShipPackage],
    ];
}

export function ShipmentsCatalog({ lang, labels }: { lang: Lang; labels: CatalogLabels }) {
    const c = SHIPMENTS_CATALOG[lang];
    const directory = CATALOG[lang];
    return (
        <>
            <Endpoint method="POST" path="/v1/shipments" name={c.shipmentCreateApiName} lead={c.shipmentCreateApiDesc}
                labels={labels} optional={directory.optional} params={shipmentParams(c)}>
                <Status code={201} color="--success" label={c.resp201Shipment}><pre>{SAMPLE_201}</pre></Status>
                <Status code={409} color="--pending" label={c.resp409OrderRef}><pre>{SAMPLE_409}</pre></Status>
                <Status code={422} color="--error" label={c.resp422Shipment}><pre>{SAMPLE_422}</pre></Status>
                <Status code={403} color="--error" label={c.resp403ShipmentWrite}>
                    <p className="api-lead" style={{ margin: 0 }}>{c.resp403ShipmentWriteText}</p>
                </Status>
            </Endpoint>
            <ShipmentReadsCatalog lang={lang} labels={labels} />
        </>
    );
}
