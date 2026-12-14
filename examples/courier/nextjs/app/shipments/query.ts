// The list's filters as the query of GET /v1/shipments — pure helpers, no React.

import type { DateRange, ShipmentStatus } from "./types";

export const STATUSES: readonly ShipmentStatus[] = ["assigned", "in_transit", "at_branch", "delivered", "failed", "return_pending", "returned", "cancelled"];
export const RANGES: readonly DateRange[] = ["today", "yesterday", "week", "month", "all"];

const DAY_MS = 86_400_000;

/** What the screen filters by: the exact search term, the status chips, the date segment, and sample data. */
export interface ShipmentFilters {
    q: string;
    statuses: ReadonlySet<ShipmentStatus>;
    range: DateRange;
    isDemo: boolean;
}

/** A local instant written with its own offset: 2026-09-28T00:00:00-06:00. */
function localIso(date: Date): string {
    const offset = -date.getTimezoneOffset();
    const pad = (value: number) => String(Math.floor(Math.abs(value))).padStart(2, "0");
    const local = new Date(date.getTime() + offset * 60_000).toISOString().slice(0, 19);
    return `${local}${offset >= 0 ? "+" : "-"}${pad(offset / 60)}:${pad(offset % 60)}`;
}

/** The date segment as the API's created_from / created_to (local midnight, with its offset). */
export function rangeParams(range: DateRange, now = new Date()): { created_from?: string; created_to?: string } {
    if (range === "all") return {};
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const days = (n: number) => new Date(midnight.getTime() + n * DAY_MS);
    if (range === "today") return { created_from: localIso(midnight) };
    if (range === "yesterday") return { created_from: localIso(days(-1)), created_to: localIso(midnight) };
    return { created_from: localIso(days(range === "week" ? -7 : -30)) };
}

/** One page's query: 20 at a time, the date range, the statuses in the chips' order, the term and the cursor. */
export function pageQuery(filters: ShipmentFilters, cursor: string | null): string {
    const query = new URLSearchParams({ limit: "20", ...rangeParams(filters.range) });
    if (filters.statuses.size) query.set("status", STATUSES.filter((status) => filters.statuses.has(status)).join(","));
    if (filters.q) query.set("q", filters.q);
    if (cursor) query.set("cursor", cursor);
    return query.toString();
}
