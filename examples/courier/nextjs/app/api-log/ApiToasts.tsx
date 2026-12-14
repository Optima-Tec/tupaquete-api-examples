"use client";

// The API notifications, bottom right: one per action once its calls have answered (toasts.ts)
// — the action's name, "GET /path · N ms" or "N llamadas al API · N ms", and the worst status.
// A click opens every call of the action in the API popup. It also starts listening to the
// person's gestures (gestures.ts), which is what opens the actions.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Lang } from "../directory/types";
import type { ActionLabel, ApiAction } from "./actions";
import { ApiEntryCard } from "./ApiEntryCard";
import { ApiModal } from "./ApiModal";
import "./api-log.css";
import { statusColor, toastTone, worstStatus } from "./format";
import { listenToGestures } from "./gestures";
import { type ApiLogStrings, API_LOG } from "./strings";
import { type ApiToast, dismissToast, getServerToasts, getToasts, holdToast, releaseToast, subscribe } from "./toasts";

function labelText(t: ApiLogStrings, label: ActionLabel): string {
    if (label.kind === "named") return label.text;
    if (label.kind === "typed") return t.apiToastTyped(label.text);
    return t.apiToastAction;
}

function ToastItem({ t, toast, onOpen }: { t: ApiLogStrings; toast: ApiToast; onOpen: (action: ApiAction) => void }) {
    const { action } = toast;
    const status = worstStatus(action.entries.map((entry) => entry.status));
    const ms = Math.round(action.ended - action.started);
    const first = action.entries[0];
    const detail = action.entries.length === 1 ? `${first.method} ${first.path}` : t.apiToastCalls(action.entries.length);
    return (
        <button type="button" className={`api-toast ${toastTone(status)}${toast.leaving ? " leaving" : ""}`} title={t.apiToastOpen}
            onClick={() => { dismissToast(toast.id); onOpen(action); }}
            onMouseEnter={() => holdToast(toast.id)} onMouseLeave={() => releaseToast(toast.id)}>
            <span className="what"><code>{labelText(t, action.label)}</code><small>{detail} · {ms} ms</small></span>
            <span className="status-badge" style={{ background: statusColor(status) }}>{status || "—"}</span>
        </button>
    );
}

/** Every call of one action, as the call log shows them. */
function ActionDialog({ t, action, onClose }: { t: ApiLogStrings; action: ApiAction; onClose: () => void }) {
    const [now] = useState(() => Date.now());
    return (
        <ApiModal title={labelText(t, action.label)} closeLabel={t.close} onClose={onClose}>
            <div className="api-log">
                {action.entries.map((entry) => <ApiEntryCard key={entry.id} t={t} entry={entry} now={now} />)}
            </div>
        </ApiModal>
    );
}

export function ApiToasts({ lang }: { lang: Lang }) {
    const t = API_LOG[lang];
    const toasts = useSyncExternalStore(subscribe, getToasts, getServerToasts);
    const [opened, setOpened] = useState<ApiAction | null>(null);
    const close = useCallback(() => setOpened(null), []);
    useEffect(() => listenToGestures(), []);
    return (
        <>
            <div className="api-toasts" aria-live="polite">
                {toasts.map((toast) => <ToastItem key={toast.id} t={t} toast={toast} onOpen={setOpened} />)}
            </div>
            {opened && <ActionDialog t={t} action={opened} onClose={close} />}
        </>
    );
}
