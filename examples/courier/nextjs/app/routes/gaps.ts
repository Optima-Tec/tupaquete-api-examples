// What a control needs its server to forward: on a server that does not, the control is drawn
// disabled with a dashed border (class `rt-gap`) and its tooltip names the call.

import type { RouteStrings } from "./strings";

export const RT_GAPS = {
    create: { endpoint: "POST /v1/routes" },
    changeDriver: { endpoint: "PUT /v1/routes/{id}/driver" },
    editStops: { endpoint: "PUT /v1/routes/{id}/stops" },
} as const satisfies Record<string, { endpoint: string }>;

export type RouteGap = keyof typeof RT_GAPS;

/** "Este servidor no reenvía <endpoint>" — the tooltip of a control its server does not forward. */
export function gapTitle(t: RouteStrings, gap: RouteGap): string {
    return t.rtGapTitle(RT_GAPS[gap].endpoint);
}
