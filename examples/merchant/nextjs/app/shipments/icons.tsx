// The «Envíos» screen's icons — the Lucide glyphs the admin panel draws.

import type { ReactElement } from "react";

const STROKE = {
    fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
} as const;

export const SH_ICON = {
    printer: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" /></svg>,
    search: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>,
    chevDown: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>,
    alert: <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>,
} satisfies Record<string, ReactElement>;
