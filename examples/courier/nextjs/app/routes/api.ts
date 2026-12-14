// Browser-side calls — to OUR OWN Route Handlers (app/api/routes/**, app/api/drivers), never
// to the API: the signing secret lives on the server. Each read answers { status, data,
// problem }, the same shape the directory's calls answer; the writes (the route builder's two
// POSTs, the driver change's PUT, the two edits) answer { status, payload } — each reads the problem's code
// from the payload itself.

import type { ApiResult, Problem } from "../directory/types";
import type { AvailableStopPage, Driver, RouteBuildBody, RouteDetail, RouteEndBody, RoutePage, RouteStopsBody } from "./types";

/** A write's answer as it came: its status (0 when the server was not reached) and its JSON body. */
export interface PostResult {
    status: number;
    payload: unknown;
}

async function call<T>(path: string): Promise<ApiResult<T>> {
    try {
        const response = await fetch(path);
        const payload: unknown = await response.json().catch(() => null);
        return response.ok
            ? { status: response.status, data: payload as T, problem: null }
            : { status: response.status, data: null, problem: payload as Problem | null };
    } catch {
        return { status: 0, data: null, problem: null };
    }
}

/** One page of GET /v1/routes — no `status` is the API's default: the live ones (assigned, active). */
export function listRoutes(params: URLSearchParams): Promise<ApiResult<RoutePage>> {
    return call<RoutePage>(`/api/routes?${params.toString()}`);
}

/** One route with its stops, their shipments and — while active — the driver's last point. */
export function getRoute(id: string): Promise<ApiResult<{ data: RouteDetail }>> {
    return call<{ data: RouteDetail }>(`/api/routes/${encodeURIComponent(id)}`);
}

/** GET /v1/drivers: the filter's options and each driver's vehicle. */
export function listDrivers(): Promise<ApiResult<{ data: Driver[] }>> {
    return call<{ data: Driver[] }>("/api/drivers");
}

/** One page of GET /v1/routes/available-stops: `q`, `planned`, `cursor` and `limit` pass through. */
export function listAvailableStops(params: URLSearchParams): Promise<ApiResult<AvailableStopPage>> {
    return call<AvailableStopPage>(`/api/routes/available-stops?${params.toString()}`);
}

async function send(method: "POST" | "PUT", path: string, body: unknown): Promise<PostResult> {
    try {
        const response = await fetch(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        return { status: response.status, payload: await response.json().catch(() => null) };
    } catch {
        return { status: 0, payload: null };
    }
}

/** POST /v1/routes/preview: the optimizer's order and the whole drive — nothing is saved. */
export function previewRoute(body: RouteBuildBody): Promise<PostResult> {
    return send("POST", "/api/routes/preview", body);
}

/** POST /v1/routes: the route, with the stops in the order given — 201 when created. */
export function createRoute(body: RouteBuildBody): Promise<PostResult> {
    return send("POST", "/api/routes", body);
}

/** PUT /v1/routes/{id}/driver: the route with its new driver — 200, also when it already was that driver's. */
export function changeRouteDriver(routeId: string, driverId: string): Promise<PostResult> {
    return send("PUT", `/api/routes/${encodeURIComponent(routeId)}/driver`, { driver_id: driverId });
}

/** PUT /v1/routes/{id}/stops: the stops still to visit, in order, with every confirmation given so far. */
export function setRouteStops(routeId: string, body: RouteStopsBody): Promise<PostResult> {
    return send("PUT", `/api/routes/${encodeURIComponent(routeId)}/stops`, body);
}

/** PUT /v1/routes/{id}/end: how the route ends — read `warnings` to know whether it was applied. */
export function setRouteEnd(routeId: string, body: RouteEndBody): Promise<PostResult> {
    return send("PUT", `/api/routes/${encodeURIComponent(routeId)}/end`, body);
}
