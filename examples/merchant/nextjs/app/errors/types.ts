// The shape of the "Errores y límites" guide: one case per answer the API can give when things
// do not go as expected, grouped by family.

import type { Actor, Lang } from "../directory/types";

export type ErrorFamily = "auth" | "perms" | "isolation" | "validation" | "conflicts" | "limits" | "server";

/** live: runs for real ("Probar"); doc: a documented answer; behaviour: not an error, a rule. */
export type CaseKind = "live" | "doc" | "behaviour";

/** A case's texts: its title, what it means, what to do and, for some, how to see it yourself. */
export type CaseText = readonly [title: string, meaning: string, action: string, reproduce?: string];

/** An ordinary request to this server's own Route Handlers, with a value the API refuses. */
export interface LiveRequest {
    url: string;
    method?: "POST";
    body?: unknown;
}

/** "cursor": a cursor from the live routes list, replayed under another filter (two calls). */
export type LiveCase = LiveRequest | "cursor";

export interface ErrorCase {
    id: string;
    family: ErrorFamily;
    status: number;
    kind: CaseKind;
    /** The copies it applies to; every copy when absent. */
    actors?: readonly Actor[];
    /** "METHOD /v1/path" — what the example answer came from. */
    path: string;
    live?: LiveCase;
    headers?: readonly string[];
    /** A real answer of the API (its request_id is fixed here; it changes on every call). */
    example: unknown;
    text: Record<Lang, CaseText>;
}
