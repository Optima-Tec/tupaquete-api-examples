// Pure helpers of «Aprobar ruta» — no hooks, no side effects: the selection's moves, the body
// the two POSTs take, the search marks, the drive's words and the refusal's code.

import type { AvailableStop, EndMode, RouteEnd } from "./types";

/** The API's cap: the optimizer plans a route in a single request. */
export const RB_MAX_STOPS = 25;
/** Available stops asked per page. */
export const RB_PAGE = 20;
export const RB_VEHICLE_EMOJI: Record<string, string> = { DRIVE: "🚗", TWO_WHEELER: "🏍️", BICYCLE: "🚲", WALK: "🚶" };

export type BuilderStopKind = "pickup" | "dropoff";

/** A stop with a pickup is blue, as in the admin; the rest are dropoffs. */
export function builderKind(stop: AvailableStop): BuilderStopKind {
    return stop.has_pickup ? "pickup" : "dropoff";
}

export function hasPickup(stops: readonly AvailableStop[]): boolean {
    return stops.some((stop) => stop.has_pickup);
}

/** A merchant's own pickup stop: the one kind that withholds deliveries until it is planned. */
export function collects(stop: { actions: readonly { type: string; merchant_id: string | null }[] }): boolean {
    return stop.actions.some((action) => action.type === "pickup" && Boolean(action.merchant_id));
}

/** `planned`, comma-joined and sorted: the merchant pickups chosen so far — the API lists the deliveries waiting on them. */
export function plannedOf(stops: readonly AvailableStop[]): string {
    return stops.filter(collects).map((stop) => stop.id).sort().join(",");
}

/** The name a notice calls a stop by. */
export function stopLabel(stop: AvailableStop): string {
    return stop.contact_name || stop.address_text;
}

/** Drop `id` on `targetId`'s place (after it when moving down, before it when moving up); null = the end. */
export function moveStop(stops: AvailableStop[], id: string, targetId: string | null): AvailableStop[] {
    const from = stops.findIndex((s) => s.id === id);
    if (from === -1 || id === targetId) return stops; // nothing moves: the same list
    const target = targetId ? stops.findIndex((s) => s.id === targetId) : stops.length - 1;
    const next = [...stops];
    const [stop] = next.splice(from, 1);
    next.splice(target, 0, stop);
    return next;
}

/** The optimizer's order; a stop it did not name keeps its place after the ones it did. */
export function applyOrder(stops: readonly AvailableStop[], order: readonly string[]): AvailableStop[] {
    const byId = new Map(stops.map((s) => [s.id, s]));
    const ordered = order.map((id) => byId.get(id)).filter((s): s is AvailableStop => Boolean(s));
    return ordered.concat(stops.filter((s) => !order.includes(s.id)));
}

export function routeEnd(mode: EndMode, finalStopId: string): RouteEnd {
    return mode === "end_at_stop" ? { mode, final_stop_id: finalStopId } : { mode };
}

/** The sample data's search, as the API's `q`: contact, phone, address or tracking number. */
export function matchesQuery(stop: AvailableStop, q: string): boolean {
    const needle = q.toLowerCase();
    if (!needle) return true;
    const fields = [stop.contact_name, stop.contact_phone, stop.address_text, ...stop.actions.map((a) => a.tracking_number)];
    return fields.some((value) => String(value).toLowerCase().includes(needle));
}

/** The text split around the search term: odd parts are the matches, marked as the admin highlights them. */
export function markParts(text: string, q: string): string[] {
    if (!q) return [text];
    const pattern = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
    return text.split(pattern);
}

export function formatDistance(meters: number, locale: string): string {
    return `${(meters / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} km`;
}

export function formatDuration(seconds: number): string {
    const minutes = Math.round(seconds / 60);
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

/** The refusal's code: the last part of the problem's `type`, or this server's own `code`. */
export function problemCode(problem: { type?: unknown; code?: unknown }): string {
    if (typeof problem.type === "string") return problem.type.split("/").pop() ?? "";
    return typeof problem.code === "string" ? problem.code : "";
}
