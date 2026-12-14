"use client";

// «Cambiar conductor»: which route's popup is open, the PUT /v1/routes/{id}/driver in flight,
// its refusal, and — after a 200 — the pill next to the button, until the popup opens again.

import { useCallback, useState } from "react";
import { changeRouteDriver, type PostResult } from "./api";
import type { RouteDetail } from "./types";

export interface DriverChangeModel {
    /** The route whose popup is open, or null. */
    routeId: string | null;
    saving: boolean;
    /** The last refusal (status 0 when the server was not reached), cleared by the next try. */
    problem: PostResult | null;
    /** The last change that went through: the route, and the driver it is now for. */
    done: { routeId: string; name: string } | null;
    open: (routeId: string) => void;
    close: () => void;
    save: (driverId: string) => void;
}

/** `onChanged` runs once the API answers 200: reload the live list and read the route again. */
export function useDriverChange(onChanged: (routeId: string) => void): DriverChangeModel {
    const [routeId, setRouteId] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [problem, setProblem] = useState<PostResult | null>(null);
    const [done, setDone] = useState<DriverChangeModel["done"]>(null);

    const open = useCallback((id: string) => {
        setRouteId(id);
        setSaving(false);
        setProblem(null);
        setDone(null);
    }, []);
    const close = useCallback(() => setRouteId(null), []);

    const save = useCallback(async (driverId: string) => {
        if (!routeId || saving) return;
        const id = routeId;
        setSaving(true);
        setProblem(null);
        const result = await changeRouteDriver(id, driverId);
        setSaving(false);
        const route = result.status === 200 ? (result.payload as { data?: RouteDetail } | null)?.data : undefined;
        if (!route) {
            setProblem(result);
            return;
        }
        setDone({ routeId: id, name: route.driver?.name ?? "" });
        setRouteId(null);
        onChanged(id);
    }, [routeId, saving, onChanged]);

    return { routeId, saving, problem, done, open, close, save: (driverId) => void save(driverId) };
}
