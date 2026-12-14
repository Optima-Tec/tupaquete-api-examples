// «Aprobar ruta»'s state and how each step changes it — a pure reducer, no hooks: the driver,
// the stops chosen in order, how the route ends, the optimizer's drive, and the answer of the
// last POST (the refusal, or the route created, and what the API corrected in `warnings`).

import { applyOrder, hasPickup, moveStop, RB_MAX_STOPS, stopLabel } from "./builder-logic";
import type { AvailableStop, EndMode, RouteWarning } from "./types";

/** Why the builder stopped: the final stop missing (checked here), or the API's refusal of one of the two POSTs. */
export type BuilderProblem =
    | { kind: "finalRequired" }
    | { kind: "preview" | "create"; status: number; payload: unknown };

export interface Drive {
    distance_m: number;
    duration_s: number;
}

export interface CreatedRoute {
    id: string;
    driver: string;
    count: number;
    /** The create's 201 `warnings`: what the API corrected (end_mode_forced). */
    warnings: RouteWarning[];
}

export interface BuilderState {
    driverId: string;
    selected: AvailableStop[];
    endMode: EndMode;
    finalStopId: string;
    previewing: boolean;
    drive: Drive | null;
    submitting: boolean;
    problem: BuilderProblem | null;
    created: CreatedRoute | null;
    /** Off: the admin's rule (a pickup means a round trip). On: send the end chosen and let the API correct it. */
    anyEnd: boolean;
    /** The preview's 200 `warnings`, shown under the optimizer's drive. */
    warnings: RouteWarning[];
    /** A merchant pickup's removal took these stops off the route (the API no longer offers them). */
    dropped: { stops: string; pickup: string } | null;
}

export const BUILDER_START: BuilderState = {
    driverId: "", selected: [], endMode: "round_trip", finalStopId: "",
    previewing: false, drive: null, submitting: false, problem: null, created: null,
    anyEnd: false, warnings: [], dropped: null,
};

export type BuilderAction =
    | { type: "driver"; id: string; branchChanged: boolean }
    | { type: "add"; stop: AvailableStop; before: string | null }
    | { type: "remove"; id: string }
    | { type: "dropped"; ids: string[]; pickup: string }
    | { type: "move"; id: string; targetId: string | null }
    | { type: "endMode"; mode: EndMode }
    | { type: "anyEnd"; on: boolean }
    | { type: "finalStop"; id: string }
    | { type: "problem"; problem: BuilderProblem | null }
    | { type: "previewStart" }
    | { type: "previewDone"; order: string[]; drive: Drive; warnings: RouteWarning[] }
    | { type: "previewFailed"; problem: BuilderProblem }
    | { type: "submitStart" }
    | { type: "submitFailed"; problem: BuilderProblem }
    | { type: "created"; created: CreatedRoute };

/**
 * Any change to the selection: the optimizer's drive and its warnings no longer apply, and a
 * pickup forces the round trip — unless the switch sends the end chosen anyway.
 */
function withSelection(state: BuilderState, selected: AvailableStop[]): BuilderState {
    return {
        ...state, selected, drive: null, problem: null, created: null, warnings: [], dropped: null,
        endMode: hasPickup(selected) && !state.anyEnd ? "round_trip" : state.endMode,
        finalStopId: selected.some((s) => s.id === state.finalStopId) ? state.finalStopId : "",
    };
}

/** A stop joins the end of the route — or, dropped on another, that one's place. */
function addStop(state: BuilderState, stop: AvailableStop, before: string | null): BuilderState {
    const { selected } = state;
    if (selected.some((s) => s.id === stop.id) || selected.length >= RB_MAX_STOPS) return state;
    const added = selected.concat(stop);
    return withSelection(state, before ? moveStop(added, stop.id, before) : added);
}

/** The API, asked again without a merchant pickup, no longer offers these stops: off the route, and said. */
function dropped(state: BuilderState, ids: string[], pickup: string): BuilderState {
    const gone = state.selected.filter((s) => ids.includes(s.id));
    if (!gone.length) return state;
    const next = withSelection(state, state.selected.filter((s) => !ids.includes(s.id)));
    return { ...next, dropped: { stops: gone.map(stopLabel).join(", "), pickup } };
}

function move(state: BuilderState, id: string, targetId: string | null): BuilderState {
    const moved = moveStop(state.selected, id, targetId);
    return moved === state.selected ? state : withSelection(state, moved);
}

/** The admin empties the selection when the driver changes branch: a route is one branch's. */
function setDriver(state: BuilderState, id: string, branchChanged: boolean): BuilderState {
    const cleared = branchChanged ? { selected: [], drive: null, warnings: [] } : {};
    return { ...state, ...cleared, driverId: id, problem: null, created: null };
}

/** Any change to how the route ends: the optimizer's drive, the refusal and the warnings no longer apply. */
function withEnd(state: BuilderState, end: Partial<Pick<BuilderState, "endMode" | "finalStopId" | "anyEnd">>): BuilderState {
    return { ...state, ...end, drive: null, problem: null, warnings: [] };
}

/** The switch off with a pickup chosen: back to the admin's rule, the round trip. */
function setAnyEnd(state: BuilderState, on: boolean): BuilderState {
    return withEnd(state, { anyEnd: on, endMode: !on && hasPickup(state.selected) ? "round_trip" : state.endMode });
}

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
    switch (action.type) {
        case "driver": return setDriver(state, action.id, action.branchChanged);
        case "add": return addStop(state, action.stop, action.before);
        case "remove": return withSelection(state, state.selected.filter((s) => s.id !== action.id));
        case "dropped": return dropped(state, action.ids, action.pickup);
        case "move": return move(state, action.id, action.targetId);
        case "endMode": return withEnd(state, { endMode: action.mode });
        case "anyEnd": return setAnyEnd(state, action.on);
        case "finalStop": return withEnd(state, { finalStopId: action.id });
        case "problem": return { ...state, problem: action.problem };
        case "previewStart": return { ...state, previewing: true, problem: null, created: null };
        case "previewDone": return { ...state, previewing: false, selected: applyOrder(state.selected, action.order), drive: action.drive, warnings: action.warnings };
        case "previewFailed": return { ...state, previewing: false, problem: action.problem };
        case "submitStart": return { ...state, submitting: true, problem: null, created: null };
        case "submitFailed": return { ...state, submitting: false, problem: action.problem };
        case "created": return { ...BUILDER_START, created: action.created };
    }
}
