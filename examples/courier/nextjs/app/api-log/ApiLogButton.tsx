"use client";

// "{ } Respuesta del API": the button with the screen's call count, and the popup it opens —
// what this server asked the API on this screen and what the API answered, newest first.

import { useCallback, useState } from "react";
import { ApiEntryCard } from "./ApiEntryCard";
import { ApiModal } from "./ApiModal";
import { type ApiLogEntry, type ApiScreen, clearApiLog } from "./store";
import type { ApiLogStrings } from "./strings";
import { useApiLog } from "./useApiLog";

interface ApiLogDialogProps {
    t: ApiLogStrings;
    entries: readonly ApiLogEntry[];
    isDemo: boolean;
    onClose: () => void;
    /** «Limpiar»: forget this screen's calls; the popup stays open and shows it empty. */
    onClear: () => void;
}

function ApiLogDialog({ t, entries, isDemo, onClose, onClear }: ApiLogDialogProps) {
    const [now] = useState(() => Date.now());
    // With sample data on, the calls made before it was turned on are still shown — the button
    // counts them — under a note that says they are from before.
    let body;
    if (entries.length === 0) body = <p className="api-empty">{isDemo ? t.apiLogDemo : t.apiLogEmpty}</p>;
    else {
        body = (
            <>
                <div className="api-log-bar">
                    <p className="api-intro">{isDemo ? t.apiLogDemoBefore : t.apiLogIntro}</p>
                    <button type="button" className="btn-sm" onClick={onClear}>{t.apiLogClear}</button>
                </div>
                <div className="api-log">
                    {entries.map((entry) => <ApiEntryCard key={entry.id} t={t} entry={entry} now={now} />)}
                </div>
            </>
        );
    }
    return <ApiModal title={t.apiLogTitle} closeLabel={t.close} onClose={onClose}>{body}</ApiModal>;
}

interface ApiLogButtonProps {
    t: ApiLogStrings;
    screen: ApiScreen;
    /** The screen shows sample data: the popup says no call was made. */
    isDemo: boolean;
}

export function ApiLogButton({ t, screen, isDemo }: ApiLogButtonProps) {
    const entries = useApiLog(screen);
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);
    const clear = useCallback(() => clearApiLog(screen), [screen]);
    return (
        <>
            <button type="button" className="api-btn" onClick={() => setOpen(true)}>
                <code>{"{ }"}</code>{t.apiBtn}{entries.length > 0 && <span className="count">{entries.length}</span>}
            </button>
            {open && <ApiLogDialog t={t} entries={entries} isDemo={isDemo} onClose={close} onClear={clear} />}
        </>
    );
}
