// Editing a route, the pure part: which stops are still to visit, the buffer laid out the way
// route_edit lays it out, what a save sends and in which order, and what the admin checks first. No
// state and no calls — useRouteEdit holds the state and makes the calls.

import type { EditStrings } from "./edit-strings";
import type { AvailableStop, EndMode, RouteDetail, RouteEndBody, RouteStop, RouteStopsBody, RouteWarning } from "./types";

export interface EditEnd {
    mode: EndMode;
    final_stop_id: string | null;
}

/** The buffer: the stops still to visit, in order, and how the route ends. */
export interface EditBuffer {
    open: string[];
    end: EditEnd;
}

/** Every confirmation given so far in this save — each retry sends all of them. */
export interface Confirmations {
    loaded: string[];
    atBranch: string[];
    completion: boolean;
}

export type EditDoor = "stops" | "end";

/** A route stop, or one taken from «Disponibles» drawn as one until it is saved. */
export type DrawnStop = RouteStop & { added?: boolean; contact_name?: string | null; contact_phone?: string | null };

export const NO_CONFIRMATIONS: Confirmations = { loaded: [], atBranch: [], completion: false };

const SETTLED = new Set(["completed", "failed", "cancelled"]);

export const isSettled = (stop: RouteStop): boolean => SETTLED.has(stop.status);
/** A stop still to visit: not the return to the branch, nothing done there yet. */
export const isOpen = (stop: RouteStop): boolean => !stop.return_to_base && !SETTLED.has(stop.status);
export const openIds = (route: RouteDetail): string[] => route.stops.filter(isOpen).map((stop) => stop.id);
export const endOf = (route: RouteDetail): EditEnd => ({ mode: route.end?.mode ?? "round_trip", final_stop_id: route.end?.final_stop_id ?? null });
export const bufferOf = (route: RouteDetail): EditBuffer => ({ open: openIds(route), end: endOf(route) });
/** A pickup counts while pending, in progress or completed — the driver holds the package; a failed one collected nothing. */
export const collects = (stop: RouteStop): boolean => stop.actions.some((a) => a.type === "pickup" && a.status !== "failed");

const sameEnd = (a: EditEnd, b: EditEnd): boolean => a.mode === b.mode && (a.mode !== "end_at_stop" || a.final_stop_id === b.final_stop_id);
const sameList = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, i) => id === b[i]);

export const stopsChanged = (base: RouteDetail, buffer: EditBuffer): boolean => !sameList(openIds(base), buffer.open);
export const endChanged = (base: RouteDetail, buffer: EditBuffer): boolean => !sameEnd(endOf(base), buffer.end);
export const isDirty = (base: RouteDetail, buffer: EditBuffer): boolean => stopsChanged(base, buffer) || endChanged(base, buffer);

/** An available stop, drawn as a pending route stop until it is saved. */
export function asRouteStop(stop: AvailableStop): DrawnStop {
    return {
        id: stop.id, sequence: 0, status: "pending", is_current: false, return_to_base: false,
        address_text: stop.address_text, address_detail: stop.address_detail, lat: stop.lat, lng: stop.lng,
        window_start: stop.window_start, window_end: stop.window_end, pod_required: false, pin_required: false,
        customer_id: stop.customer_id, customer_address_id: stop.customer_address_id,
        contact_name: stop.contact_name, contact_phone: stop.contact_phone, added: true,
        actions: stop.actions.map((a) => ({ type: a.type, tracking_number: a.tracking_number, merchant_id: a.merchant_id, status: "pending", completed_at: null, failure_reason: null })),
    };
}

/**
 * The route as it will be once saved, in route_edit's own order: a stop done keeps its slot, the open
 * slots take the buffer in order, what is left of it follows, and the return goes last.
 */
export function layout(base: RouteDetail, buffer: EditBuffer, added: ReadonlyMap<string, DrawnStop>): DrawnStop[] {
    const queue = buffer.open.map((id) => base.stops.find((stop) => stop.id === id) ?? added.get(id)).filter((stop): stop is DrawnStop => Boolean(stop));
    const placed = base.stops.filter((stop) => !stop.return_to_base).flatMap((stop) => (isOpen(stop) ? queue.splice(0, 1) : [stop]));
    return [...placed, ...queue, ...base.stops.filter((stop) => stop.return_to_base)];
}

/**
 * The list's `planned` for this route: the merchant pickups among its open stops, sorted and comma-joined —
 * the API then lists the deliveries waiting on them, and the string changes only when one of them joins or leaves.
 */
export function plannedOfRoute(stops: readonly DrawnStop[], open: readonly string[]): string {
    return stops.filter((stop) => open.includes(stop.id) && collects(stop)).map((stop) => stop.id).sort().join(",");
}

/** The admin's end rules follow the stops: a pickup means a round trip, and a final stop taken off asks for another. */
export function followRules(buffer: EditBuffer, stops: readonly DrawnStop[], anyEnd: boolean): EditBuffer {
    const customers = stops.filter((stop) => !stop.return_to_base);
    if (!anyEnd && customers.some(collects)) return { ...buffer, end: { mode: "round_trip", final_stop_id: null } };
    if (buffer.end.mode === "end_at_stop" && !customers.some((stop) => stop.id === buffer.end.final_stop_id)) {
        return { ...buffer, end: { mode: "end_at_stop", final_stop_id: null } };
    }
    return buffer;
}

/**
 * The calls a save still needs, in the order the API takes them: the stops first, so the end is judged
 * against the stops the route keeps — unless they take off the stop the route ends at, which the stops
 * call refuses (final_stop_invalid): then the end goes first.
 */
export function plan(base: RouteDetail, buffer: EditBuffer): EditDoor[] {
    const stops = stopsChanged(base, buffer);
    const end = endChanged(base, buffer);
    const was = endOf(base);
    const losesFinal = was.mode === "end_at_stop" && openIds(base).includes(was.final_stop_id ?? "") && !buffer.open.includes(was.final_stop_id ?? "");
    const order: EditDoor[] = stops && end && losesFinal ? ["end", "stops"] : ["stops", "end"];
    return order.filter((door) => (door === "stops" ? stops : end));
}

/** What the API would refuse for sure, said before calling it — the admin checks the same. */
export function localProblem(e: EditStrings, base: RouteDetail, buffer: EditBuffer): string {
    if (buffer.end.mode !== "end_at_stop") return "";
    if (!buffer.end.final_stop_id) return e.edFinalRequired;
    const finalIsNew = !base.stops.some((stop) => stop.id === buffer.end.final_stop_id);
    return plan(base, buffer)[0] === "end" && finalIsNew ? e.edFinalIsNew : "";
}

/** One call's body: the version read, the part, and every confirmation given so far. */
export function stopsBody(base: RouteDetail, buffer: EditBuffer, confirm: Confirmations): RouteStopsBody {
    return {
        version: base.version, stops: [...buffer.open],
        ...(confirm.loaded.length ? { confirmed_loaded_shipment_ids: confirm.loaded } : {}),
        ...(confirm.atBranch.length ? { confirmed_at_branch_shipment_ids: confirm.atBranch } : {}),
        ...(confirm.completion ? { confirm_completion: true as const } : {}),
    };
}
export function endBody(base: RouteDetail, buffer: EditBuffer, confirm: Confirmations): RouteEndBody {
    return {
        version: base.version, mode: buffer.end.mode,
        ...(buffer.end.mode === "end_at_stop" && buffer.end.final_stop_id ? { final_stop_id: buffer.end.final_stop_id } : {}),
        ...(confirm.completion ? { confirm_completion: true as const } : {}),
    };
}

/**
 * The admin's notice before a save that closes the route (savingClosesRoute): every stop done, and the
 * return waived — or, with no return, nothing left to visit.
 */
export function closesRoute(base: RouteDetail, buffer: EditBuffer, customers: readonly DrawnStop[]): "" | "end" | "stops" {
    if (base.status !== "active" || !isDirty(base, buffer) || !customers.every(isSettled)) return "";
    const hasReturn = base.stops.some((stop) => stop.return_to_base);
    if (buffer.end.mode === "end_at_stop" && customers.some((stop) => stop.id === buffer.end.final_stop_id)) return hasReturn ? "end" : "stops";
    return hasReturn ? "" : "stops";
}

/** The pickup stops a correction names (pickup_stop_ids), by the address the route shows. */
export function namedWarnings(warnings: RouteWarning[] | undefined, route: RouteDetail, added: ReadonlyMap<string, DrawnStop>): RouteWarning[] {
    return (warnings ?? []).map((w) => ({
        ...w,
        pickupNames: (w.pickup_stop_ids ?? []).map((id) => route.stops.find((stop) => stop.id === id) ?? added.get(id))
            .filter((stop): stop is DrawnStop => Boolean(stop)).map((stop) => stop.address_text),
    }));
}

/** The problem's code: the last segment of its `type` URL. */
export function problemCode(payload: unknown): string {
    const type = (payload as { type?: unknown } | null)?.type;
    return typeof type === "string" ? type.split("/").pop() ?? "" : "";
}

/** One of the three questions a route under way asks before saving, with the packages it names. */
export interface EditAsk {
    kind: "loaded" | "atBranch" | "close";
    door: EditDoor;
    ids: string[];
}

/** The question behind a 422, or null when the refusal is not one of the three. */
export function askFor(code: string, door: EditDoor, payload: unknown): EditAsk | null {
    const ids = (field: string): string[] => {
        const value = (payload as Record<string, unknown> | null)?.[field];
        return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
    };
    if (code === "cannot_add_shelved_unconfirmed") return { kind: "loaded", door, ids: ids("unconfirmed_shelved_shipment_ids") };
    if (code === "cannot_remove_dispatched_unconfirmed") return { kind: "atBranch", door, ids: ids("unconfirmed_dispatched_shipment_ids") };
    if (code === "cannot_complete_route_unconfirmed") return { kind: "close", door, ids: [] };
    return null;
}

/** The answer joins every confirmation given so far. */
export function withAnswer(confirm: Confirmations, ask: EditAsk): Confirmations {
    if (ask.kind === "loaded") return { ...confirm, loaded: [...confirm.loaded, ...ask.ids] };
    if (ask.kind === "atBranch") return { ...confirm, atBranch: [...confirm.atBranch, ...ask.ids] };
    return { ...confirm, completion: true };
}

/** Refusals that leave the buffer stale: the route is read again and the buffer starts over from it. */
export const RELOAD_CODES: ReadonlySet<string> = new Set(["route_changed", "cannot_list_settled_stops", "route_not_editable"]);
