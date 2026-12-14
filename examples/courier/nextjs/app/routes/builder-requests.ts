// «Aprobar ruta»'s two POSTs, as steps of the builder's state: «Optimizar» asks
// POST /v1/routes/preview for the order (nothing is saved), «Aprobar ruta» sends the stops in
// the order on screen to POST /v1/routes. No hooks: each one reads the state it was given and
// tells the reducer what happened.

import type { Dispatch } from "react";
import { createRoute, listAvailableStops, previewRoute } from "./api";
import { demoAvailable } from "./builder-demo";
import { collects, routeEnd } from "./builder-logic";
import type { BuilderAction, BuilderState } from "./builder-state";
import type { AvailableStop, RouteBuildBody, RoutePreview, RouteWarning } from "./types";

function buildBody(state: BuilderState): RouteBuildBody {
    return { driver_id: state.driverId, stops: state.selected.map((s) => s.id), end: routeEnd(state.endMode, state.finalStopId) };
}

/** Ending at a stop needs that stop: said here, before any call. */
function missingFinal(state: BuilderState, dispatch: Dispatch<BuilderAction>): boolean {
    if (state.endMode !== "end_at_stop" || state.finalStopId) return false;
    dispatch({ type: "problem", problem: { kind: "finalRequired" } });
    return true;
}

/** POST /v1/routes/preview: the order to drive them in, the whole drive and what the API corrected — nothing is saved. */
export async function runPreview(state: BuilderState, isDemo: boolean, dispatch: Dispatch<BuilderAction>): Promise<void> {
    if (state.selected.length < 2 || !state.driverId || isDemo || state.previewing) return;
    if (missingFinal(state, dispatch)) return;
    dispatch({ type: "previewStart" });
    const result = await previewRoute(buildBody(state));
    const preview = (result.payload as { data?: RoutePreview } | null)?.data;
    if (result.status === 200 && preview) {
        const drive = { distance_m: preview.distance_m, duration_s: preview.duration_s };
        dispatch({ type: "previewDone", order: preview.stops, drive, warnings: namePickups(preview.warnings, state.selected) });
    } else {
        dispatch({ type: "previewFailed", problem: { kind: "preview", status: result.status, payload: result.payload } });
    }
}

/**
 * The pickup stops a correction names (pickup_stop_ids), as the screen shows them: address and
 * contact — read from the stops on screen now, since the card starts over once the route exists.
 */
function namePickups(warnings: RouteWarning[] | undefined, stops: AvailableStop[]): RouteWarning[] {
    return (warnings ?? []).map((warning) => ({
        ...warning,
        pickupNames: (warning.pickup_stop_ids ?? [])
            .map((id) => stops.find((stop) => stop.id === id))
            .filter((stop): stop is AvailableStop => stop !== undefined)
            .map((stop) => `${stop.address_text}${stop.contact_name ? ` (${stop.contact_name})` : ""}`),
    }));
}

/** What the card needs to start over once the route exists. */
export interface CreateContext {
    isDemo: boolean;
    driverName: string;
    dispatch: Dispatch<BuilderAction>;
    /** The route was created: the card has started over; reload the live list and open it. */
    onCreated: (routeId: string) => void;
}

/** POST /v1/routes: the stops in the order on screen. As in the admin, the card starts over. */
export async function runCreate(state: BuilderState, { isDemo, driverName, dispatch, onCreated }: CreateContext): Promise<void> {
    if (!state.driverId || !state.selected.length || state.submitting || isDemo) return;
    if (missingFinal(state, dispatch)) return;
    dispatch({ type: "submitStart" });
    const result = await createRoute(buildBody(state));
    const route = (result.payload as { data?: { id: string; warnings?: RouteWarning[] } } | null)?.data;
    if (result.status !== 201 || !route) {
        dispatch({ type: "submitFailed", problem: { kind: "create", status: result.status, payload: result.payload } });
        return;
    }
    dispatch({ type: "created", created: { id: route.id, driver: driverName, count: state.selected.length, warnings: namePickups(route.warnings, state.selected) } });
    onCreated(route.id);
}

/** Whether the API still offers `stop` under `planned`: asked by its tracking number, one small call. */
async function stillOffered(stop: AvailableStop, tracking: string, planned: string, isDemo: boolean): Promise<boolean> {
    if (isDemo) return demoAvailable(planned).some((s) => s.id === stop.id);
    const params = new URLSearchParams({ limit: "100", q: tracking });
    if (planned) params.set("planned", planned);
    const result = await listAvailableStops(params);
    return result.data ? result.data.data.some((s) => s.id === stop.id) : true; // unknown: the stop stays
}

/**
 * A merchant pickup left the route: its deliveries are withheld again. The ids of the chosen
 * deliveries of that merchant the API no longer offers under the new planned set — off the route, and said.
 */
export async function withheldAgain(pickup: AvailableStop, selected: readonly AvailableStop[], planned: string, isDemo: boolean): Promise<string[]> {
    const merchantId = pickup.actions.find((a) => a.type === "pickup" && a.merchant_id)?.merchant_id ?? null;
    const candidates = selected.filter((s) => !collects(s) && s.actions.some((a) => a.type === "dropoff" && a.merchant_id === merchantId));
    const gone: string[] = [];
    for (const stop of candidates) {
        const tracking = stop.actions.find((a) => a.merchant_id === merchantId)?.tracking_number ?? "";
        if (!(await stillOffered(stop, tracking, planned, isDemo))) gone.push(stop.id);
    }
    return gone;
}
