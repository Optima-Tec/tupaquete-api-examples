"use client";

// «Refrescar»: the API has no realtime, by design — the open route is read when someone asks.
// After a read the button waits a few seconds: the API allows 60 requests a minute per key, and
// the driver's position moves at most every 10–15 s anyway (the app's GPS batches).

import { useEffect, useState } from "react";
import { RT_ICON } from "./icons";

const WAIT_MS = 10_000;

interface RefreshButtonProps {
    label: string;
    /** Why it is off while it waits — the tooltip of the disabled button. */
    waitTitle: string;
    onRefresh: () => void;
}

export function RefreshButton({ label, waitTitle, onRefresh }: RefreshButtonProps) {
    const [waiting, setWaiting] = useState(false);
    useEffect(() => {
        if (!waiting) return;
        const timer = setTimeout(() => setWaiting(false), WAIT_MS);
        return () => clearTimeout(timer);
    }, [waiting]);
    return (
        <button type="button" className="rt-btn ghost sm" disabled={waiting} title={waiting ? waitTitle : undefined}
            onClick={() => { setWaiting(true); onRefresh(); }}>
            {RT_ICON.refresh}{label}
        </button>
    );
}
