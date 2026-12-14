"use client";

// The receipt popup's two answers: the printable receipt (format=html), asked for as the popup
// opens, and the JSON label, asked for the first time its tab is picked — each one call, never
// repeated while the popup stays open (an answer after it closed goes nowhere).

import { useEffect, useRef, useState } from "react";
import { asFailure, getLabel, getLabelHtml } from "./api";
import type { FetchFailure, ShipmentLabel } from "./types";

export interface Loaded<T> {
    value: T | null;
    /** Why it could not be read: the status (0 without one) and the problem. */
    failure: FetchFailure | null;
}

/**
 * Load once, the first time `active` is true. The guard is a ref, not the effect's cleanup:
 * React's development double-run of effects must not drop the one call it made.
 */
function useLoadOnce<T>(active: boolean, load: () => Promise<T>): Loaded<T> {
    const [state, setState] = useState<Loaded<T>>({ value: null, failure: null });
    const started = useRef(false);
    useEffect(() => {
        if (!active || started.current) return;
        started.current = true;
        load().then(
            (value) => setState({ value, failure: null }),
            (error: unknown) => setState({ value: null, failure: asFailure(error) ?? { status: 0, problem: null } }),
        );
    }, [active, load]);
    return state;
}

export function useLabelHtml(trackingNumber: string): Loaded<string> {
    const [load] = useState(() => () => getLabelHtml(trackingNumber));
    return useLoadOnce(true, load);
}

export function useLabelData(trackingNumber: string, active: boolean): Loaded<{ data: ShipmentLabel }> {
    const [load] = useState(() => () => getLabel(trackingNumber));
    return useLoadOnce(active, load);
}
