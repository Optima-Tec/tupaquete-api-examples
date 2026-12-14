// How this server signed the upstream call(s) of one answer, as it reports them in the
// x-tp-example-request header (lib/route-proxy.ts): base64 of a UTF-8 JSON array. The
// signature comes shortened, so it can never be replayed; the secret never leaves the server.

/** One upstream request as the server signed it. */
export interface SignedRequest {
    method: string;
    url: string;
    headers: Record<string, string>;
    signing_string: string;
}

function isSignedRequest(value: unknown): value is SignedRequest {
    if (!value || typeof value !== "object") return false;
    const { method, url, headers, signing_string: signingString } = value as Record<string, unknown>;
    return typeof method === "string" && typeof url === "string" && typeof signingString === "string"
        && Boolean(headers) && typeof headers === "object";
}

/** The requests an answer reports, or null when it reports none (or not readably). */
export function signedRequestsOf(response: Response): SignedRequest[] | null {
    const header = response.headers.get("x-tp-example-request");
    if (!header) return null;
    try {
        const bytes = Uint8Array.from(atob(header), (char) => char.charCodeAt(0));
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        return Array.isArray(parsed) ? parsed.filter(isSignedRequest) : null;
    } catch {
        return null;
    }
}

/** The request line and the three signature headers, as one block of text. */
export function signedRequestText(signed: SignedRequest): string {
    const headers = Object.entries(signed.headers).map(([name, value]) => `${name}: ${value}`).join("\n");
    return `${signed.method} ${signed.url}\n${headers}`;
}
