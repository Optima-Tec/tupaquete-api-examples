// Route Handler helpers — SERVER-SIDE ONLY.
//
// Every Route Handler of this example does the same three things: build the signing
// client from the server environment (.env, never NEXT_PUBLIC_*), call the API, and
// pass the answer — or its RFC 9457 problem — through to the browser with the same
// status. They live here once so each handler is only what makes it different.
//
// Every answer that went upstream also says how this server signed each call, in the
// x-tp-example-request header (base64 of a JSON array — the signature shortened, so it can
// never be replayed): the viewer shows it in the call's detail. Your integration does not need it.

import { NextResponse } from "next/server";
import { ProblemDetailError, type SignedRequest, TuPaqueteClient } from "./tp-client";

/** An upstream answer to pass through: its status and its JSON body. */
export interface Upstream {
    status: number;
    body: unknown;
}

/** The signing client from the server environment, or null while the credentials are missing. */
export function clientFromEnv(): TuPaqueteClient | null {
    if (!process.env.TP_KEY_ID || !process.env.TP_SIGNING_SECRET) return null;
    return new TuPaqueteClient({
        keyId: process.env.TP_KEY_ID,
        signingSecret: process.env.TP_SIGNING_SECRET,
        baseUrl: process.env.TP_BASE_URL,
    });
}

/** Sign and forward one upstream call; problem+json and transport errors pass through with their status. */
export function forward(call: (client: TuPaqueteClient) => Promise<Upstream>): Promise<NextResponse> {
    return proxy(call, ({ status, body }, trace) => NextResponse.json(body, { status, headers: trace }));
}

/**
 * Sign and forward one upstream call whose answer is a document, not JSON (the printable
 * label): it reaches the browser as text/html, never cached; a refusal still passes through
 * as its problem+json.
 */
export function forwardHtml(call: (client: TuPaqueteClient) => Promise<string>): Promise<NextResponse> {
    return proxy(call, (html, trace) => new NextResponse(html, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...trace },
    }));
}

/** The shared path: the client, the recorded signatures, and the refusal passed through as it came. */
async function proxy<T>(
    call: (client: TuPaqueteClient) => Promise<T>,
    answer: (result: T, trace: Record<string, string>) => NextResponse,
): Promise<NextResponse> {
    const client = clientFromEnv();
    if (!client) {
        return NextResponse.json(
            { code: "not_configured", detail: "Server credentials not configured — see .env.example" },
            { status: 503 },
        );
    }
    // Recorded per request: this handler's own list, never state shared between requests.
    const signed: SignedRequest[] = [];
    const api = client.withObserver((request) => signed.push(request));
    try {
        return answer(await call(api), traceHeaders(signed));
    } catch (error) {
        if (error instanceof ProblemDetailError) {
            return NextResponse.json(error.problem, { status: error.status || 502, headers: traceHeaders(signed) });
        }
        const message = error instanceof Error ? error.message : "unknown";
        return NextResponse.json({ detail: `Upstream request failed: ${message}` }, { status: 502, headers: traceHeaders(signed) });
    }
}

/** How the upstream calls were signed, for the viewer: base64 of the UTF-8 JSON array. */
function traceHeaders(signed: readonly SignedRequest[]): Record<string, string> {
    return { "x-tp-example-request": Buffer.from(JSON.stringify(signed), "utf8").toString("base64") };
}

/** The request's JSON object body, or null when it is not one. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
    try {
        const body: unknown = await request.json();
        return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
    } catch {
        return null;
    }
}

/** A 400 for a request this server cannot even forward. */
export function badRequest(detail: string): NextResponse {
    return NextResponse.json({ detail }, { status: 400 });
}
