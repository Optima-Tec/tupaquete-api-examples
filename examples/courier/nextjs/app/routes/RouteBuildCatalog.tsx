// The reference of the route-building endpoints (courier keys) — the calls «Aprobar ruta»
// makes — for the "Endpoints" page: parameters and the answers each one can give, with real
// payloads. The live reference is /v1/docs.

import { type CatalogLabels, Endpoint, type Param, Status } from "../directory/CustomersCatalog";
import { CATALOG } from "../directory/strings";
import type { Lang } from "../directory/types";
import { ROUTES_CATALOG } from "./strings";

const SAMPLE_AVAILABLE = `{
  "data": [
    { "id": "9c1e4b27-5a3d-4f81-b6e2-0d7c9a4f3e12", "address_text": "De la iglesia de Escazú 200 m oeste",
      "address_detail": "Casa blanca, portón negro", "lat": 9.9187, "lng": -84.1397, "window_start": null, "window_end": null,
      "contact_name": "Luis Mora", "contact_phone": "+50688882222",
      "customer_id": "1d1381a3-4ac0-4352-8ca6-e4aa3e6f44a6", "customer_address_id": "dca63b28-00f6-48f9-96bf-2368c5a14762",
      "merchant_id": null, "has_pickup": false, "newest_shipment_at": "2026-09-26T15:20:04.118402+00:00",
      "actions": [ { "type": "dropoff", "tracking_number": "TP-20260926-A1B2C3", "merchant_id": "bbbbbbbb-0000-4000-8000-0000000000a1" } ],
      "withheld_deliveries": 0 }
  ],
  "meta": { "request_id": "108a66ef-45fc-400a-bdc2-145253483e64", "count": 1, "has_more": false, "next_cursor": null }
}`;

const SAMPLE_PREVIEW = `{
  "data": {
    "stops": [ "3475ac38-aa94-4216-a574-1cfe1a3afa7d", "9c1e4b27-5a3d-4f81-b6e2-0d7c9a4f3e12" ], "distance_m": 18400, "duration_s": 3100,
    "warnings": [ { "code": "end_mode_forced", "previous_end_mode": "end_at_stop", "end_mode": "round_trip", "pickup_stop_ids": [ "9c1e4b27-5a3d-4f81-b6e2-0d7c9a4f3e12" ],
                    "detail": "A stop has a pickup, so the route ends back at the branch: it was made a round_trip" } ]
  },
  "meta": { "request_id": "2f7d8e91-0c3a-4b56-9e1d-5a6b7c8d9e0f" }
}`;

const SAMPLE_FINAL_STOP = `{
  "type": "https://api.tupaquete.net/errors/final_stop_invalid",
  "status": 422,
  "title": "Validation Error",
  "detail": "end_at_stop needs final_stop_id, one of the route's stops",
  "instance": "/v1/routes/preview",
  "request_id": "20bde180-bcff-4641-bd96-d356d268173b",
  "errors": [ { "field": "end.final_stop_id", "message": "Must be one of the stops sent" } ]
}`;

const SAMPLE_OPTIMIZER = `{
  "type": "https://api.tupaquete.net/errors/optimizer_unavailable",
  "status": 503,
  "title": "Service Unavailable",
  "detail": "The route optimizer did not answer — nothing was created; try the preview again later",
  "instance": "/v1/routes/preview",
  "request_id": "5e4d3c2b-1a09-4f87-9e6d-5c4b3a291807"
}`;

const SAMPLE_CREATED = `{
  "data": {
    "id": "7e3b1c2d-4f5a-4b6c-8d9e-0f1a2b3c4d5e", "status": "assigned",
    "driver": { "id": "cccccccc-0000-4000-8000-000000000001", "name": "Andrea Solís" },
    "created_at": "2026-09-26T21:04:11.482913+00:00", "started_at": null, "completed_at": null,
    "paused_at": null, "pause_reason": null, "position": null,
    "stops": [ { "id": "9c1e4b27-5a3d-4f81-b6e2-0d7c9a4f3e12", "sequence": 1, "status": "pending", "is_current": true,
                 "return_to_base": false, "address_text": "De la iglesia de Escazú 200 m oeste", "…": "…" } ],
    "warnings": []
  },
  "meta": { "request_id": "4a5b6c7d-8e9f-4a0b-9c1d-2e3f4a5b6c7d" }
}`;

const SAMPLE_TAKEN = `{
  "type": "https://api.tupaquete.net/errors/stops_taken",
  "status": 409,
  "title": "Conflict",
  "detail": "Another route took one of these stops, or a package there stopped waiting for a route, a moment ago — list the available stops again",
  "instance": "/v1/routes",
  "request_id": "0d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f4a"
}`;

const SAMPLE_DRIVER = `{
  "type": "https://api.tupaquete.net/errors/driver_not_found",
  "status": 422,
  "title": "Validation Error",
  "detail": "No driver of this key's branch has that id — see GET /v1/drivers",
  "instance": "/v1/routes",
  "request_id": "f1a50749-5d9d-4e46-a044-9c06b2cb28b5",
  "errors": [ { "field": "driver_id", "message": "Not a driver of this key's branch" } ]
}`;

export function RouteBuildCatalog({ lang, labels }: { lang: Lang; labels: CatalogLabels }) {
    const c = ROUTES_CATALOG[lang];
    const optional = CATALOG[lang].optional;
    const body = (stops: string): readonly Param[] => [
        ["driver_id", "body", "uuid", true, c.paramBodyDriver],
        ["stops", "body", "uuid[]", true, stops],
        ["end", "body", "object", false, c.paramBodyEnd],
    ];

    return (
        <>
            <Endpoint method="GET" path="/v1/routes/available-stops" name={c.availableStopsApiName} lead={c.availableStopsApiDesc}
                labels={labels} optional={optional} params={[
                    ["q", "query", "string", false, c.paramStopsQ],
                    ["planned", "query", "uuid,uuid…", false, c.paramStopsPlanned],
                    ["cursor", "query", "string", false, c.paramCursorRoutes],
                    ["limit", "query", "1–100", false, c.paramLimitStops],
                ]}>
                <Status code={200} color="--success" label={c.resp200Available}><pre>{SAMPLE_AVAILABLE}</pre></Status>
                <Status code={403} color="--error" label={c.resp403Available}>
                    <p className="api-lead" style={{ margin: 0 }}>{c.resp403AvailableText}</p>
                </Status>
            </Endpoint>

            <Endpoint method="POST" path="/v1/routes/preview" name={c.routePreviewApiName} lead={c.routePreviewApiDesc}
                labels={labels} optional={optional} params={body(c.paramBodyStopsPreview)}>
                <Status code={200} color="--success" label={c.resp200Preview}><pre>{SAMPLE_PREVIEW}</pre></Status>
                <Status code={422} color="--error" label={c.resp422Build}><pre>{SAMPLE_FINAL_STOP}</pre></Status>
                <Status code={503} color="--error" label={c.resp503Optimizer}><pre>{SAMPLE_OPTIMIZER}</pre></Status>
            </Endpoint>

            <Endpoint method="POST" path="/v1/routes" name={c.routeCreateApiName} lead={c.routeCreateApiDesc}
                labels={labels} optional={optional} params={body(c.paramBodyStopsCreate)}>
                <Status code={201} color="--success" label={c.resp201Route}><pre>{SAMPLE_CREATED}</pre></Status>
                <Status code={409} color="--pending" label={c.resp409StopsTaken}><pre>{SAMPLE_TAKEN}</pre></Status>
                <Status code={422} color="--error" label={c.resp422Build}><pre>{SAMPLE_DRIVER}</pre></Status>
                <Status code={403} color="--error" label={c.resp403CourierWrite}>
                    <p className="api-lead" style={{ margin: 0 }}>{c.resp403CourierWriteText}</p>
                </Status>
            </Endpoint>
        </>
    );
}
