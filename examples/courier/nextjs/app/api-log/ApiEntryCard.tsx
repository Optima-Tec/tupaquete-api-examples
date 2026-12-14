"use client";

// One call in the log: method, API path, status and age; how the server signed it, when it
// says; the request body if it had one; the JSON answer and its request_id.

import { ApiPart } from "./ApiPart";
import { prettyJson, requestIdOf, statusColor } from "./format";
import type { ApiLogEntry } from "./store";
import { SignedRequestPart } from "./SignedRequestPart";
import type { ApiLogStrings } from "./strings";

interface ApiEntryCardProps {
    t: ApiLogStrings;
    entry: ApiLogEntry;
    /** When the popup opened — the ages are counted from there. */
    now: number;
}

export function ApiEntryCard({ t, entry, now }: ApiEntryCardProps) {
    const ago = Math.max(0, Math.round((now - entry.at) / 1000));
    const request = prettyJson(entry.body);
    const requestId = requestIdOf(entry.answer);
    return (
        <div className="api-entry">
            <div className="api-entry-head">
                <span className="method">{entry.method}</span><code>{entry.path}</code><span className="grow" />
                <span className="status-badge" style={{ background: statusColor(entry.status) }}>{entry.status}</span>
                <span className="soft">{t.apiAgo(ago)}</span>
            </div>
            {entry.signed?.map((signed, index) => <SignedRequestPart key={index} t={t} signed={signed} />)}
            {request && <ApiPart t={t} title={t.apiRequest} json={request} />}
            <ApiPart t={t} title={t.apiResponse} json={prettyJson(entry.answer)}>
                {requestId && <div className="rid">request_id: {requestId}</div>}
            </ApiPart>
        </div>
    );
}
