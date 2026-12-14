// Pure helpers of the routes screen — no hooks, no side effects: times, how the admin
// colours a stop, and each driver's stable colour on the map.

import type { RouteStop } from "./types";

export type StopKind = "dropoff" | "pickup" | "return";

/** "14:05" in the viewer's language. */
export function clockTime(iso: string, locale: string): string {
    return new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
}

/** "25 sept., 14:05" — the same format the tracking card uses. */
export function shortDate(iso: string, locale: string): string {
    return new Date(iso).toLocaleString(locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function minutesAgo(iso: string): number {
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
}

/** A stop's kind as the admin colours it: the return to the branch, a pickup-only stop, or a dropoff. */
export function stopKind(stop: RouteStop): StopKind {
    if (stop.return_to_base) return "return";
    const types = new Set(stop.actions.map((a) => a.type));
    return types.has("pickup") && !types.has("dropoff") ? "pickup" : "dropoff";
}

/** The sequence badge's tone in the timeline. */
export function seqClass(stop: RouteStop): string {
    const kind = stopKind(stop);
    const tone = kind === "return" ? "return"
        : ["failed", "cancelled"].includes(stop.status) ? stop.status
        : kind === "pickup" && stop.status !== "completed" ? "pickup" : "";
    return `${tone}${stop.is_current ? " current" : ""}`;
}

/** The numbered pin's tone on the map (a completed pickup keeps its blue there). */
export function pinClass(stop: RouteStop): string {
    const kind = stopKind(stop);
    const tone = kind === "return" ? "return"
        : ["failed", "cancelled"].includes(stop.status) ? stop.status
        : kind === "pickup" ? "pickup" : "";
    const done = stop.status === "completed" ? " completed-pin" : "";
    return `${tone}${done}${stop.is_current ? " current" : ""}`;
}

/** Stops served (the return to the branch is not one) and how many of them are closed. */
export function progress(stops: RouteStop[]): { done: number; served: number; pct: number } {
    const served = stops.filter((s) => !s.return_to_base);
    const done = served.filter((s) => s.status === "completed" || s.status === "failed").length;
    return { done, served: served.length, pct: served.length ? Math.round((done / served.length) * 100) : 0 };
}

// The live map's per-driver colours (LiveLocationsMap.tsx): one per driver, stable by id.
const DRIVER_COLORS = ["#e74c3c", "#2ecc71", "#3498db", "#f39c12", "#9b59b6", "#1abc9c", "#e91e63", "#00bcd4"];

export function driverColor(id: string | null | undefined): string {
    let hash = 0;
    for (const char of String(id ?? "")) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return DRIVER_COLORS[hash % DRIVER_COLORS.length];
}

/** Why a call failed, in words: the network, the missing credentials, a 404, or the API's own detail. */
export function problemText(
    t: { rtOffline: string; rtSetup: string; rtNotFound: string; rtGeneric: string },
    error: { status: number; problem: { code?: string; detail?: string } | null },
): string {
    if (error.status === 0) return t.rtOffline;
    if (error.status === 503 && error.problem?.code === "not_configured") return t.rtSetup;
    if (error.status === 404) return t.rtNotFound;
    return error.problem?.detail || t.rtGeneric;
}
