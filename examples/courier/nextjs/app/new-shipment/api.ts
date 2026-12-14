// Browser-side calls — to OUR OWN Route Handlers (app/api/branches, app/api/shipments), never
// to the API: the signing secret lives on the server. The recipient search reuses the
// directory's call.

import type { ApiResult, Problem } from "../directory/types";
import type { Branch, CreateResult } from "./types";

export async function listBranches(): Promise<ApiResult<{ data: Branch[] }>> {
    try {
        const response = await fetch("/api/branches");
        const payload: unknown = await response.json().catch(() => null);
        return response.ok
            ? { status: response.status, data: payload as { data: Branch[] }, problem: null }
            : { status: response.status, data: null, problem: payload as Problem | null };
    } catch {
        return { status: 0, data: null, problem: null };
    }
}

/** POST /v1/shipments through this server; the answer, good or bad, comes back as it is. */
export async function createShipment(body: Record<string, unknown>): Promise<CreateResult> {
    try {
        const response = await fetch("/api/shipments", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
        });
        return { status: response.status, payload: await response.json().catch(() => null) };
    } catch {
        return { status: 0, payload: null };
    }
}
