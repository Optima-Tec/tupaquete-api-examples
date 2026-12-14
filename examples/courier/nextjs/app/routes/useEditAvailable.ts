"use client";

// The editor's «Disponibles»: GET /v1/routes/available-stops the first time an editable route opens,
// again after a save moves stops in or out of a route, and whenever a merchant pickup joins or
// leaves the buffer. The route's open stops go as `planned`, so a delivery whose pickup this route
// holds is listed for it. The sample data shows its own stops. An answer that arrives after
// a newer request is dropped.

import { useCallback, useEffect, useRef, useState } from "react";
import type { WriteRefusal } from "../directory/types";
import { listAvailableStops } from "./api";
import { demoAvailable } from "./builder-demo";
import type { AvailableStop } from "./types";

export interface EditAvailable {
    rows: AvailableStop[];
    hasMore: boolean;
    loading: boolean;
    loaded: boolean;
    error: WriteRefusal | null;
    reload: () => void;
}

type AvailableState = Omit<EditAvailable, "reload">;

const EMPTY: AvailableState = { rows: [], hasMore: false, loading: false, loaded: false, error: null };

/**
 * `enabled`: an editable route is open — the list is asked for once, then on reload() and when `planned`
 * (the route's open stops, comma-joined, up to 25) changes its merchant pickups.
 */
export function useEditAvailable(enabled: boolean, isDemo: boolean, planned: string): EditAvailable {
    const [state, setState] = useState<AvailableState>(EMPTY);
    const generation = useRef(0);
    const asked = useRef(false);

    const reload = useCallback(async () => {
        const mine = ++generation.current;
        asked.current = true;
        if (isDemo) {
            setState({ rows: demoAvailable(planned), hasMore: false, loading: false, loaded: true, error: null });
            return;
        }
        setState((current) => ({ ...current, loading: true, error: null }));
        const params = new URLSearchParams({ limit: "50" });
        if (planned) params.set("planned", planned);
        const result = await listAvailableStops(params);
        if (mine !== generation.current) return;
        setState(result.data
            ? { rows: result.data.data, hasMore: Boolean(result.data.meta.has_more), loading: false, loaded: true, error: null }
            : { rows: [], hasMore: false, loading: false, loaded: true, error: { status: result.status, problem: result.problem } });
    }, [isDemo, planned]);

    // Sample data on or off: what was loaded belongs to the other mode.
    useEffect(() => {
        asked.current = false;
        setState(EMPTY);
    }, [isDemo]);
    // A merchant pickup joined or left the buffer: the deliveries it unlocks come or go with it.
    const collecting = useRef("");
    useEffect(() => {
        const now = planned;
        if (collecting.current === now) return;
        const before = collecting.current;
        collecting.current = now;
        if (enabled && asked.current && before !== now) void reload();
    }, [enabled, planned, reload]);
    useEffect(() => {
        if (enabled && !asked.current) void reload();
    }, [enabled, reload]);

    return { ...state, reload: () => void reload() };
}
