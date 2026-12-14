// The reference of the customers endpoints, for the "Endpoints" page: parameters and the
// answers each one can give, with real payloads. The live reference is /v1/docs.

import type { ReactNode } from "react";
import { CATALOG } from "./strings";
import type { Lang } from "./types";

/** The column headers and words the page's own catalogue already translates. */
export interface CatalogLabels {
    paramsTitle: string;
    responsesTitle: string;
    thParam: string;
    thWhere: string;
    thType: string;
    thDesc: string;
    required: string;
}

const ADDRESS = `{ "id": "fb920e0a-b5b1-4e04-a24f-a5a4453e8e90", "address_text": "Casa, Escazú", "address_detail": "Portón negro",
            "is_default": true, "place_id": null, "location": { "lat": 9.918, "lng": -84.135 },
            "district": { "id": 121, "name": "Escazu", "canton": "Escazu", "province": "San Jose" } }`;

const SAMPLE_LIST = `{
  "data": [ { "id": "f1815383-798d-4a8f-9c74-6b11c4a710c2", "name": "Ana Rojas", "phone": "+50688881234", "email": null,
              "merchant": { "id": "5e0c1a2b-3d4e-4f60-8a7b-9c0d1e2f3a4b", "name": "Zapatos Mora" },
              "shipments": { "received": 3, "sent": 0 }, "addresses": [ … ] } ],
  "meta": { "request_id": "8a813995-ee5d-4e14-bcbf-56e9efe31e01", "count": 1, "has_more": false, "next_cursor": null }
}`;

const SAMPLE_CUSTOMER = `{
  "data": { "id": "f1815383-798d-4a8f-9c74-6b11c4a710c2", "name": "Ana Rojas", "phone": "+50688881234", "email": null,
            "merchant": null, "created_at": "2026-09-21T16:02:11.482913+00:00", "updated_at": "2026-09-21T16:02:11.482913+00:00",
            "shipments": { "received": 0, "sent": 0 }, "addresses": [] },
  "meta": { "request_id": "8a813995-ee5d-4e14-bcbf-56e9efe31e01" }
}`;

const SAMPLE_409 = `{
  "type": "https://api.tupaquete.net/errors/duplicate_identity",
  "status": 409,
  "title": "Conflict",
  "detail": "A customer with this phone and name already exists",
  "existing_id": "f1815383-798d-4a8f-9c74-6b11c4a710c2",
  "request_id": "0b3b1845-8429-43aa-84f7-dc9eac224c1f"
}`;

const SAMPLE_ADDRESS = `{
  "data": ${ADDRESS},
  "meta": { "request_id": "8a813995-ee5d-4e14-bcbf-56e9efe31e01" }
}`;

const SAMPLE_404 = `{
  "type": "https://api.tupaquete.net/errors/not_found",
  "status": 404,
  "title": "Not Found",
  "detail": "Customer not found",
  "request_id": "0b3b1845-8429-43aa-84f7-dc9eac224c1f"
}`;

/** A 422 as the API words it: one entry per refused field. */
function sample422(field: string, message: string): string {
    return `{
  "type": "https://api.tupaquete.net/errors/validation-error",
  "status": 422,
  "title": "Validation Error",
  "detail": "Request validation failed",
  "errors": [ { "field": "${field}", "message": "${message}" } ]
}`;
}

export type Param = readonly [name: string, where: "path" | "query" | "body", type: string, required: boolean, description: string];

/** One answer of an endpoint, folded: the status badge and what it means. */
export function Status({ code, color, label, children }: { code: number; color: string; label: string; children: ReactNode }) {
    return (
        <details>
            <summary><span className="status-badge" style={{ background: `var(${color})` }}>{code}</span> {label}</summary>
            <div>{children}</div>
        </details>
    );
}

/** One operation, folded: method, path, what it does, its parameters (when it has any) and its answers. */
export function Endpoint({ method, path, name, lead, params, labels, optional, children }: {
    method: "GET" | "POST" | "PUT"; path: string; name: string; lead: string; params: readonly Param[];
    labels: CatalogLabels; optional: string; children: ReactNode;
}) {
    return (
        <details className="endpoint">
            <summary className="endpoint-row">
                <span className={`method${method === "GET" ? "" : ` ${method.toLowerCase()}`}`}>{method}</span>
                <code>{path}</code>
                <span className="endpoint-name">{name}</span>
            </summary>
            <div className="endpoint-body">
                <p className="api-lead" style={{ marginTop: 0 }}>{lead}</p>
                {params.length > 0 && <>
                <h4>{labels.paramsTitle}</h4>
                <table>
                    <thead><tr><th>{labels.thParam}</th><th>{labels.thWhere}</th><th>{labels.thType}</th><th>{labels.thDesc}</th></tr></thead>
                    <tbody>
                        {params.map(([param, where, type, required, description]) => (
                            <tr key={param}>
                                <td><code>{param}</code></td><td>{where}</td>
                                <td>{type} · {required ? labels.required : optional}</td><td>{description}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                </>}
                <h4>{labels.responsesTitle}</h4>
                {children}
            </div>
        </details>
    );
}

export function CustomersCatalog({ lang, labels }: { lang: Lang; labels: CatalogLabels }) {
    const c = CATALOG[lang];
    const id: Param = ["id", "path", "uuid", true, c.paramCustomerId];
    const forbidden = (read: boolean) => (
        <Status code={403} color="--error" label={read ? c.resp403Read : c.resp403Write}>
            <p className="api-lead" style={{ margin: 0 }}>{c.resp403Text}</p>
        </Status>
    );
    const notFound = <Status code={404} color="--pending" label={c.resp404}><pre>{SAMPLE_404}</pre></Status>;

    return (
        <>
            <Endpoint method="GET" path="/v1/customers" name={c.listName} lead={c.listDesc} labels={labels} optional={c.optional}
                params={[
                    ["q", "query", "string", false, c.paramQ], ["phone", "query", "string", false, c.paramPhone],
                    ["sort", "query", "string", false, c.paramSort], ["cursor", "query", "string", false, c.paramCursor],
                    ["limit", "query", "integer", false, c.paramLimit],
                ]}>
                <Status code={200} color="--success" label={c.resp200List}><pre>{SAMPLE_LIST}</pre></Status>
                <Status code={422} color="--error" label={c.resp422}><pre>{sample422("phone", "Use either q or phone, not both")}</pre></Status>
                {forbidden(true)}
            </Endpoint>

            <Endpoint method="GET" path="/v1/customers/{id}" name={c.getName} lead={c.getDesc} labels={labels} optional={c.optional} params={[id]}>
                <Status code={200} color="--success" label={c.resp200Get}><pre>{SAMPLE_CUSTOMER}</pre></Status>
                {notFound}
                {forbidden(true)}
            </Endpoint>

            <Endpoint method="POST" path="/v1/customers" name={c.createName} lead={c.createDesc} labels={labels} optional={c.optional}
                params={[
                    ["name", "body", "string", true, c.paramName], ["phone", "body", "string", true, c.paramBodyPhone],
                    ["email", "body", "string", false, c.paramEmail], ["merchant_id", "body", "uuid", false, c.paramMerchantId],
                ]}>
                <Status code={201} color="--success" label={c.resp201Create}><pre>{SAMPLE_CUSTOMER}</pre></Status>
                <Status code={409} color="--pending" label={c.resp409Create}>
                    <p className="api-lead" style={{ marginTop: 0 }}>{c.resp409CreateText}</p><pre>{SAMPLE_409}</pre>
                </Status>
                <Status code={422} color="--error" label={c.resp422}><pre>{sample422("phone", "phone is required: E.164 with the plus sign, e.g. +50688887777")}</pre></Status>
                {forbidden(false)}
            </Endpoint>

            <Endpoint method="POST" path="/v1/customers/{id}/addresses" name={c.addressName} lead={c.addressDesc} labels={labels} optional={c.optional}
                params={[
                    id,
                    ["address_text", "body", "string", true, c.paramAddressText],
                    ["address_detail", "body", "string", false, c.paramAddressDetail],
                    ["location", "body", "{ lat, lng }", true, c.paramLocation],
                    ["is_default", "body", "boolean", false, c.paramIsDefault],
                ]}>
                <Status code={201} color="--success" label={c.resp201Address}><pre>{SAMPLE_ADDRESS}</pre></Status>
                <Status code={200} color="--success" label={c.resp200Address}>
                    <p className="api-lead" style={{ margin: 0 }}>{c.resp200AddressText}</p>
                </Status>
                {notFound}
                <Status code={422} color="--error" label={c.resp422}><pre>{sample422("location", "location (0,0) is not a point — send an approximate point; the courier can correct the exact point at delivery")}</pre></Status>
                {forbidden(false)}
            </Endpoint>
        </>
    );
}
