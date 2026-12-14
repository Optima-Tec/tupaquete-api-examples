// The reference of the routes, driver-change, route-edit and drivers endpoints (courier keys), for the "Endpoints" page:
// parameters and the answers each one can give, with real payloads. The live reference is /v1/docs.

import { type CatalogLabels, Endpoint, type Param, Status } from "../directory/CustomersCatalog";
import { CATALOG } from "../directory/strings";
import type { Lang } from "../directory/types";
import { RouteEditCatalog } from "./RouteEditCatalog";
import { ROUTES, ROUTES_CATALOG } from "./strings";

const SAMPLE_LIST = `{
  "data": [
    {
      "id": "5eed0000-1035-4000-8000-000000000301",
      "status": "active",
      "driver": { "id": "cccccccc-0000-4000-8000-000000000001", "name": "Andrea Solís" },
      "stops_done": 3,
      "stops_total": 5,
      "created_at": "2026-09-25T21:46:55.572396+00:00",
      "started_at": "2026-09-25T22:46:55.572396+00:00",
      "completed_at": null
    }
  ],
  "meta": { "request_id": "92931ae9-aa0e-4e4f-b735-7cb525b94b44", "count": 1, "has_more": false, "next_cursor": null }
}`;

const SAMPLE_422 = `{
  "type": "https://api.tupaquete.net/errors/validation-error",
  "status": 422,
  "title": "Validation Error",
  "detail": "Request validation failed",
  "request_id": "0b3b1845-8429-43aa-84f7-dc9eac224c1f",
  "errors": [ { "field": "cursor", "message": "Cursor was issued under other filters — start again from the first page" } ]
}`;

const SAMPLE_ROUTE = `{
  "data": {
    "id": "5eed0000-1035-4000-8000-000000000301",
    "status": "active",
    "driver": { "id": "cccccccc-0000-4000-8000-000000000001", "name": "Andrea Solís" },
    "created_at": "2026-09-25T21:46:55.572396+00:00",
    "started_at": "2026-09-25T22:46:55.572396+00:00",
    "completed_at": null,
    "paused_at": null,
    "pause_reason": null,
    "version": 7,
    "end": { "mode": "round_trip", "final_stop_id": null },
    "position": {
      "lat": 9.9219, "lng": -84.0489, "heading": 135, "speed_mps": 6.2, "accuracy_m": 8,
      "recorded_at": "2026-09-26T00:47:10.000+00:00",
      "freshness": "live"
    },
    "stops": [
      {
        "id": "5eed0000-1035-4000-8000-000000000201",
        "sequence": 1,
        "status": "completed",
        "is_current": false,
        "return_to_base": false,
        "address_text": "Barrio Escalante, avenida 7, calle 33",
        "address_detail": "Casa esquinera portón negro",
        "lat": 9.9354,
        "lng": -84.0712,
        "window_start": null,
        "window_end": null,
        "pod_required": true,
        "pin_required": false,
        "customer_id": null,
        "customer_address_id": null,
        "actions": [
          {
            "type": "dropoff",
            "tracking_number": "TP-20260925-A1B2C3",
            "merchant_id": null,
            "status": "completed",
            "completed_at": "2026-09-25T23:11:55.572396+00:00",
            "failure_reason": null
          }
        ]
      }
    ]
  },
  "meta": { "request_id": "c0d1e2f3-a4b5-4c6d-8e7f-9a0b1c2d3e4f" }
}`;

const SAMPLE_404 = `{
  "type": "https://api.tupaquete.net/errors/not_found",
  "status": 404,
  "title": "Not Found",
  "detail": "Route not found",
  "request_id": "27b283ee-580e-4ba0-ae7c-b480f45231c6"
}`;

const SAMPLE_DRIVERS = `{
  "data": [
    { "id": "cccccccc-0000-4000-8000-000000000001", "name": "Andrea Solís", "branch_id": "3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b", "vehicle_type": "TWO_WHEELER", "active": true },
    { "id": "cccccccc-0000-4000-8000-000000000002", "name": "Marco Rojas", "branch_id": "3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b", "vehicle_type": "DRIVE", "active": true }
  ],
  "meta": { "request_id": "4b963539-d920-49a9-a1cd-189c055604d8", "count": 2 }
}`;

const SAMPLE_DRIVER_CHANGED = `{
  "data": {
    "id": "7e3b1c2d-4f5a-4b6c-8d9e-0f1a2b3c4d5e", "status": "assigned",
    "driver": { "id": "cccccccc-0000-4000-8000-000000000001", "name": "Andrea Solís" },
    "created_at": "2026-09-28T21:04:11.482913+00:00", "started_at": null, "completed_at": null,
    "paused_at": null, "pause_reason": null, "position": null, "stops": [ "…" ]
  },
  "meta": { "request_id": "4a5b6c7d-8e9f-4a0b-9c1d-2e3f4a5b6c7d" }
}`;

const SAMPLE_NOT_ASSIGNABLE = `{
  "type": "https://api.tupaquete.net/errors/route_not_assignable",
  "status": 409,
  "title": "Conflict",
  "detail": "The route is active — only an assigned route, not yet started, can change its driver",
  "instance": "/v1/routes/7e3b1c2d-4f5a-4b6c-8d9e-0f1a2b3c4d5e/driver",
  "request_id": "0d1e2f3a-4b5c-4d6e-8f7a-9b0c1d2e3f4a"
}`;

const SAMPLE_DRIVER_INACTIVE = `{
  "type": "https://api.tupaquete.net/errors/driver_inactive",
  "status": 422,
  "title": "Validation Error",
  "detail": "The driver is inactive and takes no new routes",
  "instance": "/v1/routes/7e3b1c2d-4f5a-4b6c-8d9e-0f1a2b3c4d5e/driver",
  "request_id": "f1a50749-5d9d-4e46-a044-9c06b2cb28b5",
  "errors": [ { "field": "driver_id", "message": "Inactive driver" } ]
}`;

export function RoutesCatalog({ lang, labels }: { lang: Lang; labels: CatalogLabels }) {
    const c = ROUTES_CATALOG[lang];
    const optional = CATALOG[lang].optional;
    const forbidden = (
        <Status code={403} color="--error" label={c.resp403Courier}>
            <p className="api-lead" style={{ margin: 0 }}>{c.resp403CourierText}</p>
        </Status>
    );
    const listParams: readonly Param[] = [
        ["status", "query", "string", false, c.paramRouteStatus],
        ["driver_id", "query", "uuid", false, c.paramDriverId],
        ["created_from", "query", "ISO 8601", false, c.paramCreatedFrom],
        ["created_to", "query", "ISO 8601", false, c.paramCreatedTo],
        ["cursor", "query", "string", false, c.paramCursorRoutes],
        ["limit", "query", "integer", false, c.paramLimitRoutes],
    ];

    return (
        <>
            <Endpoint method="GET" path="/v1/routes" name={ROUTES[lang].routesApiName} lead={c.routesListApiDesc}
                labels={labels} optional={optional} params={listParams}>
                <Status code={200} color="--success" label={c.resp200Routes}><pre>{SAMPLE_LIST}</pre></Status>
                <Status code={422} color="--error" label={c.resp422Cursor}><pre>{SAMPLE_422}</pre></Status>
                {forbidden}
            </Endpoint>

            <Endpoint method="GET" path="/v1/routes/{id}" name={c.routesGetApiName} lead={c.routesGetApiDesc}
                labels={labels} optional={optional} params={[["id", "path", "uuid", true, c.paramRouteId]]}>
                <Status code={200} color="--success" label={c.resp200Route}><pre>{SAMPLE_ROUTE}</pre></Status>
                <Status code={404} color="--warning" label={c.resp404Route}><pre>{SAMPLE_404}</pre></Status>
                {forbidden}
            </Endpoint>

            <Endpoint method="PUT" path="/v1/routes/{id}/driver" name={c.routeDriverApiName} lead={c.routeDriverApiDesc}
                labels={labels} optional={optional}
                params={[["id", "path", "uuid", true, c.paramRouteId], ["driver_id", "body", "uuid", true, c.paramBodyDriver]]}>
                <Status code={200} color="--success" label={c.resp200RouteDriver}><pre>{SAMPLE_DRIVER_CHANGED}</pre></Status>
                <Status code={409} color="--pending" label={c.resp409RouteNotAssignable}><pre>{SAMPLE_NOT_ASSIGNABLE}</pre></Status>
                <Status code={422} color="--error" label={c.resp422RouteDriver}><pre>{SAMPLE_DRIVER_INACTIVE}</pre></Status>
                <Status code={404} color="--pending" label={c.resp404Route}>
                    <p className="api-lead" style={{ margin: 0 }}>{c.resp404RouteDriverText}</p>
                </Status>
            </Endpoint>

            <RouteEditCatalog lang={lang} labels={labels} />

            <Endpoint method="GET" path="/v1/drivers" name={c.driversApiName} lead={c.driversApiDesc}
                labels={labels} optional={optional} params={[]}>
                <Status code={200} color="--success" label={c.resp200Drivers}><pre>{SAMPLE_DRIVERS}</pre></Status>
                {forbidden}
            </Endpoint>
        </>
    );
}
