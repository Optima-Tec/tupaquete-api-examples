// API notifications — a tiny module store, like the call log. One per action, bottom right,
// once all its calls have answered: what was done, how many calls, the worst status, the
// time. A click opens every call of the action; otherwise it leaves on its own — 5 s, 8 s
// when something failed — and waits while the pointer is over it. At most 3 at a time; the
// bell in the header turns them off, remembered in localStorage (tp_api_toasts).

import type { ApiAction } from "./actions";

const TOAST_LIFE_MS = 5000;
const TOAST_ERROR_LIFE_MS = 8000;
/** After the pointer leaves a toast it still stays this long. */
const TOAST_LINGER_MS = 2000;
const TOAST_LEAVE_MS = 300;
const TOAST_MAX = 3;
const STORAGE_KEY = "tp_api_toasts";

export interface ApiToast {
    id: number;
    action: ApiAction;
    /** Fading out: drawn for a moment more, then removed. */
    leaving: boolean;
}

const EMPTY: readonly ApiToast[] = [];
let toasts: readonly ApiToast[] = EMPTY;
let nextId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function readSwitch(): boolean {
    try {
        return typeof window === "undefined" || localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
        return true; // storage blocked: keep them on
    }
}
let enabled = readSwitch();

function emit(): void {
    for (const listener of listeners) listener();
}

export function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export const getToasts = (): readonly ApiToast[] => toasts;
export const getServerToasts = (): readonly ApiToast[] => EMPTY;
export const getToastsOn = (): boolean => enabled;
/** On the server the switch reads "on"; the browser's own choice follows after hydration. */
export const getServerToastsOn = (): boolean => true;

/** Did any call of the action fail — so its notification stays longer? */
function failed(action: ApiAction): boolean {
    return action.entries.some((entry) => entry.status >= 400 || entry.status === 0);
}

/** Leave in `ms` — the life of a new toast, or the linger after the pointer leaves. */
export function scheduleToast(id: number, ms: number): void {
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(() => dismissToast(id), ms));
}

/** The pointer is over it: it waits. */
export function holdToast(id: number): void {
    clearTimeout(timers.get(id));
    timers.delete(id);
}

export function releaseToast(id: number): void {
    scheduleToast(id, TOAST_LINGER_MS);
}

export function dismissToast(id: number): void {
    holdToast(id);
    if (!toasts.some((toast) => toast.id === id && !toast.leaving)) return;
    toasts = toasts.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast));
    emit();
    setTimeout(() => {
        toasts = toasts.filter((toast) => toast.id !== id);
        emit();
    }, TOAST_LEAVE_MS);
}

/** An action closed with calls in it: one notification, unless they are switched off. */
export function notifyAction(action: ApiAction): void {
    if (!enabled) return;
    const id = nextId++;
    toasts = [...toasts, { id, action, leaving: false }];
    emit();
    const shown = toasts.filter((toast) => !toast.leaving);
    for (const oldest of shown.slice(0, Math.max(0, shown.length - TOAST_MAX))) dismissToast(oldest.id);
    scheduleToast(id, failed(action) ? TOAST_ERROR_LIFE_MS : TOAST_LIFE_MS);
}

/** The bell: on/off, remembered per browser; off clears what is on screen. */
export function toggleToasts(): void {
    enabled = !enabled;
    try {
        localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
        // per-session only
    }
    if (!enabled) for (const toast of toasts) dismissToast(toast.id);
    emit();
}
