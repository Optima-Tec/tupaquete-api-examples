// The reference of the two route edits — PUT /v1/routes/{id}/stops and PUT /v1/routes/{id}/end,
// courier keys — for the "Endpoints" page: parameters and the answers each one can give, with real
// payloads. The live reference is /v1/docs.

import { type CatalogLabels, Endpoint, Status } from "../directory/CustomersCatalog";
import { CATALOG } from "../directory/strings";
import type { Lang } from "../directory/types";
import { ROUTES_CATALOG } from "./strings";

const ERRORS = "https://api.tupaquete.net/errors/";
const STOPS = "/v1/routes/5eed0000-1035-4000-8000-000000000302/stops";
const END = "/v1/routes/5eed0000-1035-4000-8000-000000000302/end";

function problem(code: string, status: number, title: string, detail: string, instance: string, requestId: string, extra = ""): string {
    return `{
  "type": "${ERRORS}${code}",
  "status": ${status},
  "title": "${title}",
  "detail": "${detail}",
  "instance": "${instance}",
  "request_id": "${requestId}"${extra}
}`;
}

const SAMPLE_STOPS_EDITED = `{
  "data": {
    "id": "5eed0000-1035-4000-8000-000000000302", "status": "active",
    "driver": { "id": "cccccccc-0000-4000-8000-000000000002", "name": "Marco Rojas" },
    "version": 8, "end": { "mode": "round_trip", "final_stop_id": null },
    "stops": [ "…" ],
    "warnings": []
  },
  "meta": { "request_id": "6b1f0c2e-3d4a-4e5b-8c6d-7e8f9a0b1c2d" }
}`;

const SAMPLE_END_FORCED = `{
  "data": {
    "id": "5eed0000-1035-4000-8000-000000000303", "status": "assigned",
    "version": 2, "end": { "mode": "round_trip", "final_stop_id": null },
    "stops": [ "…" ],
    "warnings": [
      {
        "code": "end_mode_forced",
        "previous_end_mode": "open_path",
        "end_mode": "round_trip",
        "pickup_stop_ids": [ "5eed0000-1035-4000-8000-000000000210" ],
        "detail": "A stop has a pickup, so the route ends back at the branch: it was made a round_trip"
      }
    ]
  },
  "meta": { "request_id": "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f" }
}`;

const SAMPLE_ASK = problem("cannot_add_shelved_unconfirmed", 422, "Validation Error",
    "Some packages being added are at the branch — confirm they are already in the vehicle: send them, with every package confirmed so far, in confirmed_loaded_shipment_ids",
    STOPS, "4dde6240-7838-4d07-9c2b-687608e1d9bb", ',\n  "unconfirmed_shelved_shipment_ids": [ "eeeeeeee-0000-4000-8000-000000000001" ]');
const SAMPLE_CHANGED = problem("route_changed", 409, "Conflict",
    "The route changed since you read it — nothing was written; read it again (GET /v1/routes/{id}) and send its version",
    STOPS, "285be509-3b5e-4671-88a8-f3f5dc51008d");
const SAMPLE_SETTLED = problem("cannot_list_settled_stops", 422, "Validation Error",
    "stops lists only the stops still to visit — a stop completed, failed or cancelled keeps its place, and the return to the branch belongs to the end",
    STOPS, "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d");
const SAMPLE_CLOSE = problem("cannot_complete_route_unconfirmed", 422, "Validation Error",
    "This edit would complete the route, and a completed route does not reopen — send confirm_completion: true to close it",
    END, "42f67b02-1a9c-4e28-a895-7302f2432513");
const SAMPLE_UNREAD = (part: string, requestId: string): string => problem("route_edited_unread", 502, "Bad Gateway",
    "The edit was written, but the route could not be read back — read it with GET /v1/routes/{id} before resending: a resend is refused 409",
    `/v1/routes/5eed0000-1035-4000-8000-000000000302/${part}`, requestId, ',\n  "version": 8,\n  "warnings": []');
const SAMPLE_CLOSED = problem("route_not_editable", 409, "Conflict",
    "The route is completed — only an assigned or active route can be edited", END, "7f6e5d4c-3b2a-4190-8f7e-6d5c4b3a2190");

export function RouteEditCatalog({ lang, labels }: { lang: Lang; labels: CatalogLabels }) {
    const c = ROUTES_CATALOG[lang];
    const optional = CATALOG[lang].optional;
    const notFound = (
        <Status code={404} color="--pending" label={c.resp404Route}>
            <p className="api-lead" style={{ margin: 0 }}>{c.resp404RouteEditText}</p>
        </Status>
    );
    return (
        <>
            <Endpoint method="PUT" path="/v1/routes/{id}/stops" name={c.routeStopsApiName} lead={c.routeStopsApiDesc}
                labels={labels} optional={optional}
                params={[
                    ["id", "path", "uuid", true, c.paramRouteId],
                    ["version", "body", "integer", true, c.paramBodyVersion],
                    ["stops", "body", "uuid[]", true, c.paramBodyEditStops],
                    ["confirmed_loaded_shipment_ids", "body", "uuid[]", false, c.paramBodyConfirmLoaded],
                    ["confirmed_at_branch_shipment_ids", "body", "uuid[]", false, c.paramBodyConfirmAtBranch],
                    ["confirm_completion", "body", "boolean", false, c.paramBodyConfirmCompletion],
                ]}>
                <Status code={200} color="--success" label={c.resp200RouteEdited}><pre>{SAMPLE_STOPS_EDITED}</pre></Status>
                <Status code={422} color="--error" label={c.resp422RouteEditAsk}><pre>{SAMPLE_ASK}</pre></Status>
                <Status code={409} color="--pending" label={c.resp409RouteEdit}><pre>{SAMPLE_CHANGED}</pre></Status>
                <Status code={502} color="--error" label={c.resp502RouteEdited}><pre>{SAMPLE_UNREAD("stops", "5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d")}</pre></Status>
                <Status code={422} color="--error" label={c.resp422RouteEditStops}><pre>{SAMPLE_SETTLED}</pre></Status>
                {notFound}
            </Endpoint>

            <Endpoint method="PUT" path="/v1/routes/{id}/end" name={c.routeEndApiName} lead={c.routeEndApiDesc}
                labels={labels} optional={optional}
                params={[
                    ["id", "path", "uuid", true, c.paramRouteId],
                    ["version", "body", "integer", true, c.paramBodyVersion],
                    ["mode", "body", "string", true, c.paramBodyEndMode],
                    ["final_stop_id", "body", "uuid", false, c.paramBodyEndFinal],
                    ["confirm_completion", "body", "boolean", false, c.paramBodyConfirmCompletion],
                ]}>
                <Status code={200} color="--success" label={c.resp200RouteEdited}><pre>{SAMPLE_END_FORCED}</pre></Status>
                <Status code={422} color="--error" label={c.resp422RouteEditEnd}><pre>{SAMPLE_CLOSE}</pre></Status>
                <Status code={409} color="--pending" label={c.resp409RouteEditEnd}><pre>{SAMPLE_CLOSED}</pre></Status>
                <Status code={502} color="--error" label={c.resp502RouteEdited}><pre>{SAMPLE_UNREAD("end", "6c7d8e9f-0a1b-4c2d-9e3f-4a5b6c7d8e9f")}</pre></Status>
                {notFound}
            </Endpoint>
        </>
    );
}
