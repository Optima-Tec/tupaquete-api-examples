// Browser-side calls — to OUR OWN Route Handlers (app/api/shipments/**), never to the API: the
// signing secret lives on the server. A call that does not answer 2xx rejects with a
// FetchFailure: its status (0 when the network itself failed) and its problem+json.

import type { Problem } from "../directory/types";
import type { FetchFailure, ShipmentLabel, ShipmentPage } from "./types";

async function failure(response: Response): Promise<FetchFailure> {
    return { status: response.status, problem: await response.json().catch(() => null) as Problem | null };
}

async function getJson<T>(path: string): Promise<T> {
    let response: Response;
    try {
        response = await fetch(path);
    } catch {
        throw { status: 0, problem: null } satisfies FetchFailure;
    }
    if (!response.ok) throw await failure(response);
    return await response.json() as T;
}

const labelPath = (trackingNumber: string) => `/api/shipments/${encodeURIComponent(trackingNumber)}/label`;

/** One page of GET /v1/shipments, under the query the screen built (query.ts). */
export function listShipments(query: string): Promise<ShipmentPage> {
    return getJson<ShipmentPage>(`/api/shipments?${query}`);
}

/** The JSON label: the data to lay out your own. */
export function getLabel(trackingNumber: string): Promise<{ data: ShipmentLabel }> {
    return getJson<{ data: ShipmentLabel }>(labelPath(trackingNumber));
}

/** The courier's printable receipt, as the HTML document the API answers with format=html. */
export async function getLabelHtml(trackingNumber: string): Promise<string> {
    const response = await fetch(`${labelPath(trackingNumber)}?format=html`);
    if (!response.ok) throw await failure(response);
    return response.text();
}

/** Whatever a call rejected with, as a FetchFailure (a network error has no status). */
export function asFailure(error: unknown): FetchFailure | null {
    return error !== null && typeof error === "object" && "status" in error ? error as FetchFailure : null;
}
