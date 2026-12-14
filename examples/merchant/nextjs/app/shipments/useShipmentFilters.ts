"use client";

// The screen's filters: what is typed shows at once and the exact term (`q`) follows 400 ms
// after the last keystroke, trimmed; the status chips toggle (several at once); the date
// segment picks one range; sample data swaps the API for the demo shipments. The filters come
// back as one stable object, so the list reloads only when one of them really changed.

import { useEffect, useMemo, useState } from "react";
import type { ShipmentFilters } from "./query";
import type { DateRange, ShipmentStatus } from "./types";

const DEBOUNCE_MS = 400;

export interface FilterControls {
    filters: ShipmentFilters;
    /** What the search box shows. */
    text: string;
    setText: (text: string) => void;
    toggleStatus: (status: ShipmentStatus) => void;
    setRange: (range: DateRange) => void;
    setDemo: (isDemo: boolean) => void;
}

export function useShipmentFilters(): FilterControls {
    const [text, setText] = useState("");
    const [q, setQ] = useState("");
    const [statuses, setStatuses] = useState<ReadonlySet<ShipmentStatus>>(new Set());
    const [range, setRange] = useState<DateRange>("all");
    const [isDemo, setDemo] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setQ(text.trim()), DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [text]);
    const filters = useMemo(() => ({ q, statuses, range, isDemo }), [q, statuses, range, isDemo]);
    const toggleStatus = (status: ShipmentStatus) => setStatuses((current) => {
        const next = new Set(current);
        if (next.has(status)) next.delete(status); else next.add(status);
        return next;
    });
    return { filters, text, setText, toggleStatus, setRange, setDemo };
}
