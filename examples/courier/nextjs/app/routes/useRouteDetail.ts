"use client";

// The open route: GET /v1/routes/{id}, read when it opens and again when someone asks
// («Refrescar»). The API has no realtime, by design: nothing polls on its own.

import { useCallback, useEffect, useRef, useState } from "react";
import type { WriteRefusal } from "../directory/types";
import { getRoute } from "./api";
import type { RouteDetail } from "./types";

export interface OpenRoute {
    detail: RouteDetail | null;
    error: WriteRefusal | null;
    loading: boolean;
    /** When the API last answered — null for the sample data, which never refreshes. */
    fetchedAt: Date | null;
    /** Ask again now, keeping what is on screen (the map keeps its zoom). */
    refresh: () => void;
    /** Show the route an edit answered — the same document GET /v1/routes/{id} reads. */
    replace: (route: RouteDetail) => void;
}

/** `sample` is the sample data's routes by id: with it nothing is fetched. */
export function useRouteDetail(openId: string | null, sample: Record<string, RouteDetail> | null): OpenRoute {
    const [detail, setDetail] = useState<RouteDetail | null>(null);
    const [error, setError] = useState<WriteRefusal | null>(null);
    const [loading, setLoading] = useState(false);
    const [fetchedAt, setFetchedAt] = useState<Date | null>(null);
    const again = useRef<() => void>(() => {});

    useEffect(() => {
        setDetail(null);
        setError(null);
        setFetchedAt(null);
        again.current = () => {};
        if (!openId || sample) {
            setDetail(openId && sample ? sample[openId] ?? null : null);
            setLoading(false);
            return;
        }
        const id = openId;
        let cancelled = false;
        let shown = false;

        async function load(): Promise<void> {
            const result = await getRoute(id);
            if (cancelled) return;
            setLoading(false);
            if (!result.data) {
                // A failed refresh keeps the route on screen; only a failed first load shows the error.
                if (!shown) setError({ status: result.status, problem: result.problem });
                return;
            }
            const route = result.data.data;
            shown = true;
            setDetail(route);
            setError(null);
            setFetchedAt(new Date());
        }

        again.current = () => void load();
        setLoading(true);
        void load();
        return () => {
            cancelled = true;
        };
    }, [openId, sample]);

    const refresh = useCallback(() => again.current(), []);
    const replace = useCallback((route: RouteDetail) => {
        setDetail((current) => (current && current.id === route.id ? route : current));
        setFetchedAt(new Date());
    }, []);
    return { detail, error, loading, fetchedAt, refresh, replace };
}
