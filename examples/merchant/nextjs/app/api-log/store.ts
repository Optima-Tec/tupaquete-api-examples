// The API call log — a tiny module store. Every call the page makes to its own Route Handlers
// (except /api/status) is kept, the last 40, with the screen it was made from, so each
// screen's "Respuesta del API" button can show what was asked and what came back — named by
// the API path the server forwards it to. React reads it through useSyncExternalStore
// (useApiLog.ts); the page tells it which screen is open (setApiScreen). Each call also joins
// the action of the gesture that asked for it (actions.ts), which ends in one notification.

import { type ActionCall, joinAction } from "./actions";
import { type SignedRequest, signedRequestsOf } from "./signed";

/** The screens that call the API — the page's demo tabs, and the errors guide's live cases. */
export type ApiScreen = "track" | "customers" | "routes" | "newShipment" | "shipments" | "errors";

export interface ApiLogEntry {
    id: number;
    screen: ApiScreen;
    method: string;
    /** The API path the Route Handler forwards to, with its query: /v1/customers?q=Ana */
    path: string;
    /** The request body, when the call had one. */
    body: string | null;
    status: number;
    /** The JSON answer, once read; null while it is on its way (or when it was not JSON). */
    answer: unknown;
    at: number;
    /** How long the answer took to arrive, in milliseconds. */
    ms: number;
    /** How the server signed the upstream call(s), as it reports them; null when it reports none. */
    signed: SignedRequest[] | null;
}

const LIMIT = 40;
const EMPTY: readonly ApiLogEntry[] = [];
let entries: readonly ApiLogEntry[] = EMPTY;
let screen: ApiScreen = "track";
let nextId = 1;
const listeners = new Set<() => void>();

/** The page calls this before it shows a screen, so the calls that screen makes are filed under it. */
export function setApiScreen(next: ApiScreen): void {
    screen = next;
}

export function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

export function getEntries(): readonly ApiLogEntry[] {
    return entries;
}

/** On the server nothing has been called: the log starts empty. */
export function getServerEntries(): readonly ApiLogEntry[] {
    return EMPTY;
}

function emit(): void {
    for (const listener of listeners) listener();
}

/** Our Route Handler's URL → the API path it forwards to: /api/track?ref=X → /v1/track/X, /api/<rest> → /v1/<rest>. */
export function apiPathFor(url: URL): string {
    if (url.pathname === "/api/track") return `/v1/track/${encodeURIComponent(url.searchParams.get("ref") ?? "")}`;
    return `/v1${url.pathname.slice(4)}${url.search}`;
}

/** Forget the calls one screen made: its count goes back to zero, and an open popup shows it empty. */
export function clearApiLog(target: ApiScreen): void {
    const kept = entries.filter((entry) => entry.screen !== target);
    if (kept.length === entries.length) return;
    entries = kept;
    emit();
}

function answerArrived(id: number, answer: unknown): void {
    entries = entries.map((entry) => (entry.id === id ? { ...entry, answer } : entry));
    emit();
}

/** File one call; resolves with the entry once its answer has been read (or could not be). */
function record(url: URL, init: RequestInit | undefined, response: Response, ms: number): Promise<ApiLogEntry> {
    const entry: ApiLogEntry = {
        id: nextId++,
        screen,
        method: (init?.method ?? "GET").toUpperCase(),
        path: apiPathFor(url),
        body: typeof init?.body === "string" ? init.body : null,
        status: response.status,
        answer: null,
        at: Date.now(),
        ms,
        signed: signedRequestsOf(response),
    };
    entries = [entry, ...entries].slice(0, LIMIT);
    emit();
    return response.clone().json().then((json: unknown) => {
        answerArrived(entry.id, json);
        return { ...entry, answer: json };
    }, () => entry);
}

/** Send one call, timed, and tell the action it joined when its answer is in (or it failed). */
async function tracked(native: typeof fetch, url: URL, input: RequestInfo | URL, init: RequestInit | undefined): Promise<Response> {
    const call: ActionCall | null = joinAction();
    const started = performance.now();
    let response: Response;
    try {
        response = await native(input, init);
    } catch (error) {
        call?.failed();
        throw error;
    }
    void record(url, init, response, Math.round(performance.now() - started)).then((entry) => call?.answered(entry));
    return response;
}

function urlOf(input: RequestInfo | URL): string {
    if (typeof input === "string") return input;
    return input instanceof URL ? input.href : input.url;
}

type LoggedFetch = typeof fetch & { nativeFetch?: typeof fetch };

/** Wrap window.fetch once (a hot reload re-wraps the original, never the wrapper). */
function install(): void {
    if (typeof window === "undefined") return;
    const current = window.fetch as LoggedFetch;
    const native = current.nativeFetch ?? current.bind(window);
    const logged: LoggedFetch = async (input, init) => {
        const url = new URL(urlOf(input), window.location.origin);
        if (url.pathname.startsWith("/api/") && url.pathname !== "/api/status") return tracked(native, url, input, init);
        return native(input, init);
    };
    logged.nativeFetch = native;
    window.fetch = logged;
}

install();
