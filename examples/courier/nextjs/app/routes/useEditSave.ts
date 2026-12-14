"use client";

// «Guardar cambios» for the route editor: one call per part changed, each with the version the
// previous one answered. A route under way may ask first (422, nothing written): the answer joins every
// confirmation given so far and the save goes again. A 502 route_edited_unread was written: the route is
// read again, never resent. What the save said — the notices above the end card — lives here.

import { type MutableRefObject, useCallback, useEffect, useState } from "react";
import { getRoute, setRouteEnd, setRouteStops, type PostResult } from "./api";
import type { EditStrings } from "./edit-strings";
import {
    askFor, bufferOf, type Confirmations, type EditAsk, type EditDoor, endBody, isDirty, localProblem, namedWarnings,
    NO_CONFIRMATIONS, plan, problemCode, RELOAD_CODES, stopsBody, withAnswer,
} from "./edit-logic";
import type { RouteDetail, RouteEdited, RouteWarning } from "./types";
import type { EditAvailable } from "./useEditAvailable";
import type { EditDraft } from "./useEditDraft";

export type EditProblem = { local: string } | (PostResult & { sent: string[] });

export interface Outcome {
    saving: boolean;
    problem: EditProblem | null;
    warnings: RouteWarning[];
    done: string;
    partial: string;
    /** The save met 502 route_edited_unread and read the route again: said in amber. */
    reread: string;
    ask: EditAsk | null;
}

export const QUIET: Outcome = { saving: false, problem: null, warnings: [], done: "", partial: "", reread: "", ask: null };

export interface EditSave {
    outcome: Outcome;
    clear: () => void;
    save: () => void;
    confirm: () => void;
    cancelAsk: () => void;
}

interface SaveOptions {
    e: EditStrings;
    isDemo: boolean;
    available: EditAvailable;
    /** A call answered the route: show it (and its row in the list) as answered. */
    onRoute: (route: RouteDetail) => void;
}

type Answered =
    | { refused: PostResult }
    | { route: RouteDetail | null; warnings: RouteWarning[] | undefined; reread: boolean };

/**
 * What one call left: the route it answered — or, after `502 route_edited_unread`, the route read again.
 * That 502 is not a failure: the edit WAS written and only the read-back failed, so it is never resent (a
 * resend meets the version the edit moved and is refused 409). Its body carries the warnings.
 */
async function readAnswer(result: PostResult, routeId: string): Promise<Answered> {
    const edited = result.status === 200 ? (result.payload as { data?: RouteEdited } | null)?.data : undefined;
    if (edited) return { route: edited, warnings: edited.warnings, reread: false };
    if (result.status !== 502 || problemCode(result.payload) !== "route_edited_unread") return { refused: result };
    const warnings = (result.payload as { warnings?: RouteWarning[] } | null)?.warnings;
    const again = await getRoute(routeId);
    return { route: again.data?.data ?? null, warnings, reread: true };
}

export function useEditSave(routeId: string | undefined, draft: EditDraft, saving: MutableRefObject<boolean>, options: SaveOptions): EditSave {
    const { e, isDemo, available, onRoute } = options;
    const { current, setDraft } = draft;
    const [outcome, setOutcome] = useState<Outcome>(QUIET);
    useEffect(() => setOutcome(QUIET), [routeId]);

    /** Read the route again and start the buffer over from it — the admin's «Los cambios se recargaron». */
    const reload = useCallback(async (id: string) => {
        const result = await getRoute(id);
        if (!result.data) return;
        const fresh = result.data.data;
        onRoute(fresh);
        setDraft((now) => (now.routeId === fresh.id ? { ...now, base: fresh, buffer: bufferOf(fresh), confirm: NO_CONFIRMATIONS } : now));
    }, [onRoute, setDraft]);

    const refused = useCallback(async (result: PostResult, door: EditDoor, sent: string[], kept: Pick<Outcome, "warnings" | "partial">) => {
        const code = problemCode(result.payload);
        const ask = askFor(code, door, result.payload);
        if (ask) { setOutcome({ ...QUIET, ...kept, ask }); return; }
        setOutcome({ ...QUIET, ...kept, problem: { ...result, sent } });
        if (RELOAD_CODES.has(code)) await reload(current.current.routeId ?? "");
        else if (code === "stops_taken" || code === "stops_unavailable") available.reload();
    }, [available, current, reload]);

    const run = useCallback(async (confirm: Confirmations) => {
        const start = current.current;
        if (!start.base || saving.current || isDemo || !isDirty(start.base, start.buffer)) return;
        const local = localProblem(e, start.base, start.buffer);
        if (local) { setOutcome({ ...QUIET, problem: { local } }); return; }
        saving.current = true;
        setOutcome({ ...QUIET, saving: true });
        let base = start.base;
        const warnings: RouteWarning[] = [];
        const wrote: EditDoor[] = [];
        let reread = "";
        for (const door of plan(base, start.buffer)) {
            const result = door === "stops"
                ? await setRouteStops(base.id, stopsBody(base, start.buffer, confirm))
                : await setRouteEnd(base.id, endBody(base, start.buffer, confirm));
            const answered = await readAnswer(result, base.id);
            if ("refused" in answered) {
                saving.current = false;
                if (wrote.length) available.reload();
                const partial = wrote.length ? (wrote[0] === "stops" ? e.edPartialStops : e.edPartialEnd) : "";
                await refused(answered.refused, door, door === "stops" ? start.buffer.open : [], { warnings, partial });
                return;
            }
            wrote.push(door);
            const route = answered.route;
            warnings.push(...namedWarnings(answered.warnings, route ?? base, start.added));
            if (!route) {
                // Written, but unreadable even with GET: the buffer's version is stale — say so and stop.
                saving.current = false;
                available.reload();
                setOutcome({ ...QUIET, warnings, problem: { local: e.edUnreadLost } });
                return;
            }
            if (answered.reread) reread = e.edReread;
            base = route;
            setDraft((now) => ({ ...now, base: route }));
            onRoute(route);
        }
        saving.current = false;
        const saved = base;
        setDraft((now) => ({ ...now, base: saved, buffer: bufferOf(saved), anyEnd: false, confirm: NO_CONFIRMATIONS }));
        setOutcome({ ...QUIET, warnings, reread, done: warnings.some((w) => w.code === "route_completed") ? "" : e.edSaved });
        available.reload();
    }, [available, current, e, isDemo, onRoute, refused, saving, setDraft]);

    const confirm = useCallback(() => {
        const ask = outcome.ask;
        if (!ask) return;
        const next = withAnswer(current.current.confirm, ask);
        setDraft((now) => ({ ...now, confirm: next }));
        void run(next);
    }, [current, outcome.ask, run, setDraft]);

    return {
        outcome,
        clear: () => setOutcome(QUIET),
        save: () => void run(current.current.confirm),
        confirm,
        cancelAsk: () => setOutcome((now) => ({ ...now, ask: null })),
    };
}
