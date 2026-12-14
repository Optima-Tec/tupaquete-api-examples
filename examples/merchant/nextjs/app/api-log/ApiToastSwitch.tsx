"use client";

// The bell in the header, next to the theme button: turns the API notifications on and off
// (remembered in localStorage, tp_api_toasts). Dimmed while they are off.

import { useSyncExternalStore } from "react";
import type { Lang } from "../directory/types";
import "./api-log.css";
import { API_LOG } from "./strings";
import { getServerToastsOn, getToastsOn, subscribe, toggleToasts } from "./toasts";

export function ApiToastSwitch({ lang }: { lang: Lang }) {
    const t = API_LOG[lang];
    const on = useSyncExternalStore(subscribe, getToastsOn, getServerToastsOn);
    const title = on ? t.apiToastsOn : t.apiToastsOff;
    return (
        <button type="button" className={`theme-btn api-toggle${on ? "" : " off"}`} title={title} aria-label={title}
            aria-pressed={on} onClick={toggleToasts}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
        </button>
    );
}
