// Pure helpers of the API popups — no hooks, no side effects.

/** Green for 2xx, amber for the expected 404/409, red for everything else. */
export function statusColor(status: number): string {
    if (status >= 200 && status < 300) return "var(--success)";
    if (status === 404 || status === 409) return "var(--warning)";
    return "var(--error)";
}

/** A body or an answer as indented JSON; a string that is not JSON passes as it is. */
export function prettyJson(value: unknown): string {
    if (value == null) return "";
    if (typeof value === "string") {
        try {
            return JSON.stringify(JSON.parse(value), null, 2);
        } catch {
            return value;
        }
    }
    return JSON.stringify(value, null, 2);
}

/** The request_id of an answer: at the top of a problem, under `meta` of a success. */
export function requestIdOf(answer: unknown): string | null {
    if (!answer || typeof answer !== "object") return null;
    const { request_id: top, meta } = answer as { request_id?: unknown; meta?: { request_id?: unknown } };
    const id = top ?? meta?.request_id;
    return typeof id === "string" ? id : null;
}

/** A notification's colour: none for a success, amber for the expected 404/409, red for the rest. */
export function toastTone(status: number): "" | "warn" | "bad" {
    if (status >= 200 && status < 300) return "";
    return status === 404 || status === 409 ? "warn" : "bad";
}

/** The status that tells the most: an error over a 404/409 over a success. */
export function worstStatus(statuses: readonly number[]): number {
    const rank = (status: number) => (status >= 200 && status < 300 ? 0 : status === 404 || status === 409 ? 1 : 2);
    return statuses.reduce((worst, status) => (rank(status) > rank(worst) ? status : worst), statuses[0] ?? 0);
}
