"use client";

// One list of the routes screen — the live routes or the history — one page of GET /v1/routes
// at a time, the next page asked with the cursor the previous one answered. Each list keeps
// its own cursor: a cursor only works under the filters it was issued with.

import { useCallback, useEffect, useRef, useState } from "react";
import type { WriteRefusal } from "../directory/types";
import { listRoutes } from "./api";
import type { RouteDetail, RouteSummary } from "./types";

export type RouteListKind = "live" | "history";

/** What a routes table needs to draw a list — the live one, or the sample data's. */
export interface RouteListView {
    rows: RouteSummary[];
    hasMore: boolean;
    loading: boolean;
    loaded: boolean;
    error: WriteRefusal | null;
    loadMore: () => void;
    reload: () => void;
    /** A route an edit answered: its row follows the answer, with no call. */
    patch: (route: RouteDetail) => void;
}

/** The row GET /v1/routes would answer for this route now: the return to the branch is not a served stop. */
function patched(row: RouteSummary, route: RouteDetail): RouteSummary {
    const served = route.stops.filter((stop) => !stop.return_to_base);
    const done = served.filter((stop) => stop.status === "completed" || stop.status === "failed").length;
    return { ...row, status: route.status, stops_total: served.length, stops_done: done };
}

/** The live list asks for no `status` (the API's default: assigned, active); the history for the closed ones. */
function pageParams(kind: RouteListKind, driverId: string, cursor: string | null): URLSearchParams {
    const params = new URLSearchParams({ limit: kind === "live" ? "50" : "10" });
    if (kind === "history") params.set("status", "completed,cancelled");
    if (driverId) params.set("driver_id", driverId);
    if (cursor) params.set("cursor", cursor);
    return params;
}

/**
 * `enabled` false keeps what was loaded (a closed history, the sample data on screen). The
 * first page is asked again when the driver filter changes or `reload()` is called, never
 * just because the list is shown again. An answer that arrives after that is dropped.
 */
export function useRouteList(kind: RouteListKind, driverId: string, enabled: boolean): RouteListView {
    const [rows, setRows] = useState<RouteSummary[]>([]);
    const [cursor, setCursor] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<WriteRefusal | null>(null);
    const [reloads, setReloads] = useState(0);
    const generation = useRef(0);
    const requested = useRef<string | null>(null);

    const fetchPage = useCallback(async (from: string | null, reset: boolean) => {
        const mine = ++generation.current;
        setLoading(true);
        setError(null);
        const result = await listRoutes(pageParams(kind, driverId, from));
        if (mine !== generation.current) return;
        setLoading(false);
        setLoaded(true);
        if (!result.data) {
            setError({ status: result.status, problem: result.problem });
            return;
        }
        const page = result.data;
        setRows((current) => (reset ? page.data : current.concat(page.data)));
        setCursor(page.meta.next_cursor);
        setHasMore(page.meta.has_more);
    }, [kind, driverId]);

    useEffect(() => {
        const key = `${driverId}|${reloads}`;
        if (!enabled || requested.current === key) return;
        requested.current = key;
        setRows([]);
        setCursor(null);
        setHasMore(false);
        void fetchPage(null, true);
    }, [enabled, driverId, reloads, fetchPage]);

    const loadMore = useCallback(() => {
        if (hasMore && !loading && cursor) void fetchPage(cursor, false);
    }, [hasMore, loading, cursor, fetchPage]);

    const reload = useCallback(() => setReloads((n) => n + 1), []);
    const patch = useCallback((route: RouteDetail) => {
        setRows((current) => current.map((row) => (row.id === route.id ? patched(row, route) : row)));
    }, []);

    return { rows, hasMore, loading, loaded, error, loadMore, reload, patch };
}

/** The sample data as a list: everything on one page, nothing to load. */
export function staticList(rows: RouteSummary[]): RouteListView {
    return { rows, hasMore: false, loading: false, loaded: true, error: null, loadMore: () => {}, reload: () => {}, patch: () => {} };
}
