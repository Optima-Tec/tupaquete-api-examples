"use client";

// One part of a call in the popups — the request or the response: its title, a "Copiar"
// button, and the JSON. Also the "Copiar" button on its own.

import { type ReactNode, useEffect, useState } from "react";
import { copyToClipboard } from "./clipboard";
import type { ApiLogStrings } from "./strings";

export function CopyButton({ t, text }: { t: ApiLogStrings; text: string }) {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 1600);
        return () => clearTimeout(timer);
    }, [copied]);
    return (
        <button type="button" className="btn-sm" onClick={() => { void copyToClipboard(text).then(() => setCopied(true)); }}>
            {copied ? t.apiCopied : t.apiCopy}
        </button>
    );
}

interface ApiPartProps {
    t: ApiLogStrings;
    title: string;
    /** The JSON shown; empty while the answer is on its way (no copy button then). */
    json: string;
    children?: ReactNode;
}

export function ApiPart({ t, title, json, children }: ApiPartProps) {
    return (
        <div className="part">
            <div className="part-title">{title} {json && <CopyButton t={t} text={json} />}</div>
            <pre>{json || "…"}</pre>
            {children}
        </div>
    );
}
