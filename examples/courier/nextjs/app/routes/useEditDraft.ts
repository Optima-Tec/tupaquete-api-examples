"use client";

// The route editor's buffer: the stops still to visit and the end, kept in step with the route
// on screen until the person changes something, and every change the screen makes to it — the admin's
// end rules applied after each one. No calls: useEditSave sends the buffer.

import { type MutableRefObject, useCallback, useEffect, useRef, useState } from "react";
import { asRouteStop, bufferOf, type Confirmations, type DrawnStop, type EditBuffer, followRules, isDirty, layout, NO_CONFIRMATIONS } from "./edit-logic";
import type { AvailableStop, RouteDetail } from "./types";

const MAX_STOPS = 25;
const EMPTY_BUFFER: EditBuffer = { open: [], end: { mode: "round_trip", final_stop_id: null } };

export interface Draft {
    routeId: string | null;
    /** The route as last read (or answered by a save). */
    base: RouteDetail | null;
    buffer: EditBuffer;
    /** Stops taken from «Disponibles», drawn as route stops until saved. */
    added: ReadonlyMap<string, DrawnStop>;
    /** Off: the admin's rule (a pickup means a round trip); on: send the end chosen. */
    anyEnd: boolean;
    /** Every confirmation given so far in this save. */
    confirm: Confirmations;
}

export interface EditDraft {
    draft: Draft;
    /** The draft as of now, for a save that awaits between calls. */
    current: MutableRefObject<Draft>;
    setDraft: (next: (current: Draft) => Draft) => void;
    add: (stop: AvailableStop) => void;
    remove: (id: string) => void;
    move: (id: string, targetId: string | null) => void;
    setEnd: (end: EditBuffer["end"]) => void;
    setAnyEnd: (on: boolean) => void;
    discard: () => void;
}

export const freshDraft = (route: RouteDetail | null): Draft => ({
    routeId: route?.id ?? null, base: route, buffer: route ? bufferOf(route) : EMPTY_BUFFER, added: new Map(), anyEnd: false, confirm: NO_CONFIRMATIONS,
});

/** Drop `id` on `targetId`'s place (after it when moving down, before it when moving up); null = the end. */
function moved(open: readonly string[], id: string, targetId: string | null): string[] {
    const from = open.indexOf(id);
    const target = targetId ? open.indexOf(targetId) : open.length - 1;
    if (from === -1 || target === -1 || from === target) return [...open];
    const next = [...open];
    next.splice(from, 1);
    next.splice(target, 0, id);
    return next;
}

/** `saving`: while a save runs, the route on screen does not replace the buffer. `onChange`: any change clears the last save's notices. */
export function useEditDraft(route: RouteDetail | null, saving: MutableRefObject<boolean>, onChange: () => void): EditDraft {
    const [draft, setDraft] = useState<Draft>(() => freshDraft(route));
    const current = useRef(draft);
    current.current = draft;

    useEffect(() => {
        setDraft((now) => {
            if (!route || now.routeId !== route.id) return freshDraft(route);
            if (saving.current || (now.base && isDirty(now.base, now.buffer))) return now;
            return { ...now, base: route, buffer: bufferOf(route) };
        });
    }, [route, saving]);

    const change = useCallback((next: (now: Draft) => Draft) => {
        setDraft((now) => {
            if (!now.base) return now;
            const changed = next(now);
            const stops = layout(now.base, changed.buffer, changed.added);
            return { ...changed, buffer: followRules(changed.buffer, stops, changed.anyEnd), confirm: NO_CONFIRMATIONS };
        });
        onChange();
    }, [onChange]);

    return {
        draft, current, setDraft,
        add: (stop) => change((now) => (now.buffer.open.includes(stop.id) || now.buffer.open.length >= MAX_STOPS ? now : {
            ...now, added: new Map(now.added).set(stop.id, asRouteStop(stop)), buffer: { ...now.buffer, open: [...now.buffer.open, stop.id] },
        })),
        remove: (id) => change((now) => ({ ...now, buffer: { ...now.buffer, open: now.buffer.open.filter((other) => other !== id) } })),
        move: (id, targetId) => change((now) => ({ ...now, buffer: { ...now.buffer, open: moved(now.buffer.open, id, targetId) } })),
        setEnd: (end) => change((now) => ({ ...now, buffer: { ...now.buffer, end } })),
        setAnyEnd: (on) => change((now) => ({ ...now, anyEnd: on })),
        discard: () => { setDraft(freshDraft(route)); onChange(); },
    };
}
