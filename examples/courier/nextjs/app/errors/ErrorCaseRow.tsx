"use client";

// One case of the guide: its status badge (the API log's colours), the title with its kind
// tag, what it means, what to do and — for some — how to see it yourself; then "Probar" for
// the live ones and "Ver respuesta" for all.

import { statusColor } from "../api-log/format";
import type { ErrorsStrings } from "./strings";
import type { CaseKind, CaseText, ErrorCase } from "./types";

function KindTag({ t, kind }: { t: ErrorsStrings; kind: CaseKind }) {
    const label = { live: t.errLive, doc: t.errDoc, behaviour: t.errBehaviour }[kind];
    return <span className={`err-kind ${kind}`}>{label}</span>;
}

interface ErrorCaseRowProps {
    t: ErrorsStrings;
    errorCase: ErrorCase;
    text: CaseText;
    busy: boolean;
    actions: { onTry: (errorCase: ErrorCase) => void; onExample: (errorCase: ErrorCase) => void };
}

export function ErrorCaseRow({ t, errorCase, text, busy, actions }: ErrorCaseRowProps) {
    const [title, meaning, action, reproduce] = text;
    return (
        <li className="err-case">
            <span className="status-badge" style={{ background: statusColor(errorCase.status) }}>{errorCase.status}</span>
            <div className="err-main">
                <div className="err-title">{title} <KindTag t={t} kind={errorCase.kind} /></div>
                <p>{meaning}</p>
                <p><strong>{t.errWhat}:</strong> {action}</p>
                {reproduce && <p className="soft"><strong>{t.errReproduce}:</strong> {reproduce}</p>}
            </div>
            <div className="err-actions">
                {errorCase.kind === "live" && (
                    <button type="button" className="btn-primary" disabled={busy} onClick={() => actions.onTry(errorCase)}>{t.errTry}</button>
                )}
                <button type="button" className="btn-sm" onClick={() => actions.onExample(errorCase)}>{t.errExample}</button>
            </div>
        </li>
    );
}
