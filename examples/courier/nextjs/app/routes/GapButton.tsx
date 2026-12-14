// A control whose call this server does not forward: disabled, dashed, and its tooltip names
// the call (RT_GAPS).

import type { ReactNode } from "react";
import { gapTitle, type RouteGap } from "./gaps";
import type { RouteStrings } from "./strings";

interface GapButtonProps {
    t: RouteStrings;
    gap: RouteGap;
    label: string;
    icon: ReactNode;
    /** The admin's tone for it: primary, amber, red, or ghost for the small ones. */
    tone: "primary" | "amber" | "red" | "ghost sm";
}

export function GapButton({ t, gap, label, icon, tone }: GapButtonProps) {
    return (
        <button type="button" className={`rt-btn ${tone} rt-gap`} disabled title={gapTitle(t, gap)}>
            {icon}{label}
        </button>
    );
}
