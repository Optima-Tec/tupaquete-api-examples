// «Aprobar ruta»'s own icons — the Lucide glyphs the admin's route builder draws. The ones it
// shares with the routes table (plus, minus, check, sparkles, map pin) come from RT_ICON.

import type { ReactElement } from "react";

const STROKE = {
    fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
} as const;

export const RB_ICON = {
    search: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>,
    grip: (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" />
            <circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" />
        </svg>
    ),
    flag: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><path d="M4 22v-7" /></svg>,
    bulb: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z" /></svg>,
    route: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><circle cx="6" cy="19" r="3" /><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15" /><circle cx="18" cy="5" r="3" /></svg>,
    alert: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>,
} satisfies Record<string, ReactElement>;
