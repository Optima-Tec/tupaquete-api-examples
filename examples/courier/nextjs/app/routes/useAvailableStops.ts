"use client";

// «Aprobar ruta»'s left column: GET /v1/routes/available-stops, 20 at a time, the next page asked
// with the cursor the previous one answered. The first page is asked once a driver is chosen,
// and again for every new search term (the server searches, with `q`), every change of the
// planned set (`planned`: the merchant pickups chosen — the API lists the deliveries waiting on
// them) or on `reload()`. The sample data filters its own stops. An answer that arrives
// after a newer request is dropped.

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiResult, WriteRefusal } from "../directory/types";
import { listAvailableStops } from "./api";
import { demoAvailable } from "./builder-demo";
import { matchesQuery, RB_PAGE } from "./builder-logic";
import type { AvailableStop, AvailableStopPage } from "./types";

export interface AvailableStopsView {
    rows: AvailableStop[];
    hasMore: boolean;
    loading: boolean;
    loaded: boolean;
    error: WriteRefusal | null;
    loadMore: () => void;
    reload: () => void;
    /** Forget what was loaded: the next time a driver is chosen, the first page is asked again. */
    reset: () => void;
}

/** One page — from the API, or the sample stops that match the term. */
function fetchPage(q: string, planned: string, cursor: string | null, isDemo: boolean): Promise<ApiResult<AvailableStopPage>> {
    if (isDemo) {
        const data = demoAvailable(planned).filter((stop) => matchesQuery(stop, q));
        return Promise.resolve({ status: 200, data: { data, meta: { count: data.length, has_more: false, next_cursor: null } }, problem: null });
    }
    const params = new URLSearchParams({ limit: String(RB_PAGE) });
    if (q) params.set("q", q);
    if (planned) params.set("planned", planned);
    if (cursor) params.set("cursor", cursor);
    return listAvailableStops(params);
}

export function useAvailableStops(enabled: boolean, q: string, planned: string, isDemo: boolean): AvailableStopsView {
    const [rows, setRows] = useState<AvailableStop[]>([]);
    const [cursor, setCursor] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<WriteRefusal | null>(null);
    const generation = useRef(0);
    const requested = useRef<string | null>(null);

    const load = useCallback(async (from: string | null) => {
        const mine = ++generation.current;
        setLoading(true);
        setError(null);
        if (!from) { setRows([]); setHasMore(false); }
        const result = await fetchPage(q, planned, from, isDemo);
        if (mine !== generation.current) return;
        setLoading(false);
        setLoaded(true);
        if (!result.data) {
            setError({ status: result.status, problem: result.problem });
            return;
        }
        const page = result.data;
        setRows((current) => (from ? current.concat(page.data) : page.data));
        setCursor(page.meta.next_cursor);
        setHasMore(Boolean(page.meta.has_more));
    }, [q, planned, isDemo]);

    useEffect(() => {
        const key = `${q}\n${planned}`;
        if (!enabled || requested.current === key) return;
        requested.current = key;
        void load(null);
    }, [enabled, q, planned, load]);

    const loadMore = useCallback(() => {
        if (hasMore && !loading && cursor) void load(cursor);
    }, [hasMore, loading, cursor, load]);
    const reload = useCallback(() => void load(null), [load]);
    const reset = useCallback(() => {
        generation.current += 1;
        requested.current = null;
        setRows([]); setCursor(null); setHasMore(false); setLoading(false); setLoaded(false); setError(null);
    }, []);

    return { rows, hasMore, loading, loaded, error, loadMore, reload, reset };
}
