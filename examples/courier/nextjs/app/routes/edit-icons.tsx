// The route editor's own icons — the Lucide glyphs the admin's «Descartar», «Guardar cambios»
// and its confirmation dialogs draw. The ones it shares with the routes table come from RT_ICON.

import type { ReactElement } from "react";

const STROKE = {
    fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
} as const;

export const ED_ICON = {
    undo: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>,
    save: (
        <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
            <path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
            <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7M7 3v4a1 1 0 0 0 1 1h7" />
        </svg>
    ),
    alert: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3" /><path d="M12 9v4M12 17h.01" /></svg>,
} satisfies Record<string, ReactElement>;
