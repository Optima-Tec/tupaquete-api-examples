"use client";

// Editing the open route, as one model for the screen: the buffer (useEditDraft) and its save
// (useEditSave), sharing the one flag that keeps a poll from replacing the buffer while a save runs.

import { useCallback, useRef } from "react";
import type { EditStrings } from "./edit-strings";
import { type DrawnStop, type EditBuffer, isDirty, layout } from "./edit-logic";
import type { AvailableStop, RouteDetail } from "./types";
import type { EditAvailable } from "./useEditAvailable";
import { type Draft, useEditDraft } from "./useEditDraft";
import { type Outcome, useEditSave } from "./useEditSave";

export type { EditProblem } from "./useEditSave";

export interface EditModel extends Omit<Draft, "routeId" | "confirm">, Outcome {
    editable: boolean;
    isDemo: boolean;
    dirty: boolean;
    /** The route as it will be once saved. */
    stops: DrawnStop[];
    add: (stop: AvailableStop) => void;
    remove: (id: string) => void;
    move: (id: string, targetId: string | null) => void;
    setEnd: (end: EditBuffer["end"]) => void;
    setAnyEnd: (on: boolean) => void;
    discard: () => void;
    save: () => void;
    confirm: () => void;
    cancelAsk: () => void;
}

interface EditOptions {
    e: EditStrings;
    /** The route on screen takes edits: assigned or active, on a server that forwards both PUTs — or sample data. */
    editable: boolean;
    isDemo: boolean;
    available: EditAvailable;
    /** A call answered the route: show it (and its row in the list) as answered. */
    onRoute: (route: RouteDetail) => void;
}

export function useRouteEdit(route: RouteDetail | null, { e, editable, isDemo, available, onRoute }: EditOptions): EditModel {
    const saving = useRef(false);
    const clearRef = useRef<() => void>(() => {});
    const onChange = useCallback(() => clearRef.current(), []);
    const draft = useEditDraft(route, saving, onChange);
    const saveModel = useEditSave(route?.id, draft, saving, { e, isDemo, available, onRoute });
    clearRef.current = saveModel.clear;

    const { base, buffer, added, anyEnd } = draft.draft;
    return {
        ...saveModel.outcome, base, buffer, added, anyEnd, editable, isDemo,
        dirty: Boolean(base) && isDirty(base as RouteDetail, buffer),
        stops: base ? layout(base, buffer, added) : [],
        add: draft.add, remove: draft.remove, move: draft.move, setEnd: draft.setEnd, setAnyEnd: draft.setAnyEnd, discard: draft.discard,
        save: saveModel.save, confirm: saveModel.confirm, cancelAsk: saveModel.cancelAsk,
    };
}
