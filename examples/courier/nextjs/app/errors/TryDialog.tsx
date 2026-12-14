"use client";

// After "Probar": the call(s) the live case just made, straight from the API log — what this
// server asked and what the API answered (the answer fills in as it arrives).

import { useMemo, useState } from "react";
import { ApiEntryCard } from "../api-log/ApiEntryCard";
import { ApiModal } from "../api-log/ApiModal";
import { API_LOG } from "../api-log/strings";
import { useApiLog } from "../api-log/useApiLog";
import type { Lang } from "../directory/types";

interface TryDialogProps {
    lang: Lang;
    title: string;
    /** The log ids of the calls the case made. */
    ids: readonly number[];
    onClose: () => void;
}

export function TryDialog({ lang, title, ids, onClose }: TryDialogProps) {
    const t = API_LOG[lang];
    const [now] = useState(() => Date.now());
    const logged = useApiLog("errors");
    const entries = useMemo(() => logged.filter((entry) => ids.includes(entry.id)), [logged, ids]);
    return (
        <ApiModal title={title} closeLabel={t.close} onClose={onClose}>
            {entries.length === 0
                ? <p className="api-empty">{t.apiLogEmpty}</p>
                : <div className="api-log">{entries.map((entry) => <ApiEntryCard key={entry.id} t={t} entry={entry} now={now} />)}</div>}
        </ApiModal>
    );
}
