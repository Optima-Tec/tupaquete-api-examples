"use client";

// The popup every API detail opens in — the call log, the legend, the body preview. A fixed
// overlay, like the directory's dialogs; Esc, ✕ and a click on the backdrop close it. It
// carries the styles of the whole folder (api-log.css). Clicks inside it are API chrome: they
// open no action of their own (gestures.ts) — except on a control marked data-api-action.

import { type ReactNode, useEffect } from "react";
import "../directory/directory.css";
import "./api-log.css";

interface ApiModalProps {
    title: string;
    closeLabel: string;
    onClose: () => void;
    children: ReactNode;
    /** The wide frame of the call log and the legend; a small form (Cambiar conductor) passes false. */
    wide?: boolean;
}

export function ApiModal({ title, closeLabel, onClose, children, wide = true }: ApiModalProps) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="dir-overlay" data-api-chrome="" role="dialog" aria-modal="true" aria-label={title}
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
            <div className={`dir-modal${wide ? " wide" : ""}`}>
                <header>
                    <div style={{ minWidth: 0 }}><h4>{title}</h4></div>
                    <button type="button" className="btn-sm" aria-label={closeLabel} onClick={onClose}>✕</button>
                </header>
                <div className="body">{children}</div>
            </div>
        </div>
    );
}
