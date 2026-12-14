// Actions: what one gesture of the person asked of the API. A click, a submitted form, a
// changed filter or typing in a search box opens an "action" named after what was touched
// (gestures.ts). Every call that starts while it is open joins it; once its calls have all
// answered (and no new one starts for a moment) the action closes and shows ONE notification
// with all of them (toasts.ts). Calls nobody asked for — the 15-second refresh of an active
// route — join no action: they only reach the history.

import type { ApiLogEntry } from "./store";
import { notifyAction } from "./toasts";

/** A call this long after the gesture still belongs to it. */
const ACTION_WINDOW_MS = 1200;
/** Quiet time after the last answer before the action closes. */
const ACTION_SETTLE_MS = 250;

/** What the action is called — resolved in the page's language when it is shown. */
export type ActionLabel =
    | { kind: "named"; text: string }
    | { kind: "typed"; text: string }
    | { kind: "generic" };

export interface ApiAction {
    label: ActionLabel;
    entries: ApiLogEntry[];
    pending: number;
    /** When the gesture (or its last call) happened — the window counts from here. */
    touched: number;
    /** performance.now() of the first call and of the last answer: the action's time. */
    started: number;
    ended: number;
    closeTimer: ReturnType<typeof setTimeout> | undefined;
    closed: boolean;
    /** The field being typed in, while typing keeps one action open. */
    typingIn: Element | null;
}

let openAction: ApiAction | null = null;

export function beginAction(label: ActionLabel, typingIn: Element | null = null): void {
    openAction = {
        label, entries: [], pending: 0, touched: Date.now(), started: 0, ended: 0,
        closeTimer: undefined, closed: false, typingIn,
    };
}

/** Typing on in the same field, before any call: the open action keeps going under the new text. */
export function continueTyping(field: Element, label: ActionLabel): boolean {
    const action = openAction;
    if (!action || action.closed || action.typingIn !== field || action.pending > 0 || action.entries.length > 0) return false;
    action.touched = Date.now();
    action.label = label;
    return true;
}

function currentAction(): ApiAction | null {
    return openAction && !openAction.closed && Date.now() - openAction.touched < ACTION_WINDOW_MS ? openAction : null;
}

function closeAction(action: ApiAction): void {
    action.closed = true;
    if (openAction === action) openAction = null;
    if (action.entries.length) notifyAction(action);
}

function settle(action: ApiAction): void {
    action.pending -= 1;
    if (!action.pending) action.closeTimer = setTimeout(() => closeAction(action), ACTION_SETTLE_MS);
}

/** One call's link to its action: told when the answer is in, or when the call failed. */
export interface ActionCall {
    answered: (entry: ApiLogEntry) => void;
    failed: () => void;
}

/** A call is starting: it joins the open action, if the gesture was recent enough. */
export function joinAction(): ActionCall | null {
    const action = currentAction();
    if (!action) return null;
    action.pending += 1;
    action.touched = Date.now();
    clearTimeout(action.closeTimer);
    if (!action.started) action.started = performance.now();
    return {
        answered: (entry) => {
            action.entries.push(entry);
            action.ended = performance.now();
            settle(action);
        },
        failed: () => settle(action),
    };
}
