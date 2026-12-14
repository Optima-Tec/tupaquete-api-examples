"use client";

// GET /v1/drivers once: the filter's options and each driver's vehicle, as the admin shows it
// next to the name. A server that does not forward it (no "drivers" demo) is never asked.

import { useEffect, useState } from "react";
import { listDrivers } from "./api";
import type { Driver } from "./types";

export function useDrivers(enabled: boolean): Driver[] {
    const [drivers, setDrivers] = useState<Driver[]>([]);
    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        void listDrivers().then((result) => {
            if (!cancelled) setDrivers(result.data?.data ?? []);
        });
        return () => { cancelled = true; };
    }, [enabled]);
    return drivers;
}
