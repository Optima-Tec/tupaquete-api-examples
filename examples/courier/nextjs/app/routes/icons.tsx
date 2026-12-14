// The routes screen's icons — the Lucide glyphs the admin panel's "Rutas" section draws.

import type { ReactElement } from "react";

const STROKE = {
    fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
} as const;

export const RT_ICON = {
    chevDown: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>,
    chevUp: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>,
    play: <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" /></svg>,
    archive: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><rect x="2" y="3" width="20" height="5" rx="1" /><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" /></svg>,
    square: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>,
    octagonX: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9z" /><path d="m15 9-6 6M9 9l6 6" /></svg>,
    plus: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>,
    sparkles: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M9.9 15.5a2 2 0 0 0-1.4-1.4L2.4 12.5a.5.5 0 0 1 0-1l6.1-1.6a2 2 0 0 0 1.4-1.4l1.6-6.1a.5.5 0 0 1 1 0l1.6 6.1a2 2 0 0 0 1.4 1.4l6.1 1.6a.5.5 0 0 1 0 1l-6.1 1.6a2 2 0 0 0-1.4 1.4l-1.6 6.1a.5.5 0 0 1-1 0z" /></svg>,
    refresh: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4L21 8" /><path d="M21 3v5h-5" /></svg>,
    history: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5M12 7v5l4 2" /></svg>,
    clock: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
    check: <svg viewBox="0 0 24 24" {...STROKE} strokeWidth={2.5} aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>,
    checkCircle: <svg viewBox="0 0 24 24" {...STROKE} stroke="#10b981" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></svg>,
    xCircle: <svg viewBox="0 0 24 24" {...STROKE} stroke="#ef4444" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6M9 9l6 6" /></svg>,
    ban: <svg viewBox="0 0 24 24" {...STROKE} stroke="#f97316" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m4.9 4.9 14.2 14.2" /></svg>,
    circle: <svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /></svg>,
    home: <svg viewBox="0 0 24 24" {...STROKE} strokeWidth={2.5} aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>,
    mapPin: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></svg>,
    package: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m7.5 4.3 9 5.2M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z" /><path d="M3.3 7 12 12l8.7-5M12 22V12" /></svg>,
    minus: <svg viewBox="0 0 24 24" {...STROKE} strokeWidth={2.5} aria-hidden="true"><path d="M5 12h14" /></svg>,
    userSwap: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="m19 8 2 2-2 2M21 10h-5" /></svg>,
} satisfies Record<string, ReactElement>;
