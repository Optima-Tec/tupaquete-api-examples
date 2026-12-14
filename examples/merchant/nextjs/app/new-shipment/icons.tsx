// The wizard's icons — the Lucide glyphs the admin panel's "Nuevo Envío" draws.

import type { ReactElement } from "react";

const STROKE = {
    fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
} as const;

export const NW_ICON = {
    down: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M12 17V3M6 11l6 6 6-6M19 21H5" /></svg>,
    up: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m18 9-6-6-6 6M12 3v14M5 21h14" /></svg>,
    navigation: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m3 11 19-9-9 19-2-8z" /></svg>,
    building: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18zM6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4" /></svg>,
    store: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m2 7 4.4-4.4A2 2 0 0 1 7.8 2h8.4a2 2 0 0 1 1.4.6L22 7M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4M2 7h20M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-2-1 2.7 2.7 0 0 1-4 0 2.7 2.7 0 0 1-4 0 2.7 2.7 0 0 1-4 0 2.7 2.7 0 0 1-2 1 2 2 0 0 1-2-2V7" /></svg>,
    search: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>,
    bookUser: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" /><circle cx="12" cy="8" r="2" /><path d="M15 13a3 3 0 1 0-6 0" /></svg>,
    mapPinned: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M18 8c0 3.6-6 9-6 9s-6-5.4-6-9a6 6 0 0 1 12 0" /><circle cx="12" cy="8" r="2" /><path d="M8.7 14.3 5 15l-3 7h20l-3-7-3.7-.7" /></svg>,
    left: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>,
    right: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>,
    mapPin: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></svg>,
    package: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m7.5 4.3 9 5.2M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z" /><path d="M3.3 7 12 12l8.7-5M12 22V12" /></svg>,
    check: <svg viewBox="0 0 24 24" {...STROKE} strokeWidth={2.5} aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>,
} satisfies Record<string, ReactElement>;
