"use client";

// «Recibo para imprimir»: the courier's receipt as format=html answers it, shown on its paper
// in a sandboxed frame — the receipt carries no script, and gets none; same origin only so
// «Imprimir» can open the print dialog of the frame itself. The frame grows to the receipt's
// height once it has loaded.

import { useRef, useState } from "react";
import { SH_ICON } from "./icons";
import { LabelProblem } from "./LabelProblem";
import type { ShipmentsStrings } from "./strings";
import type { Loaded } from "./useLabel";

const FRAME_MARGIN_PX = 8;

function Receipt({ t, html }: { t: ShipmentsStrings; html: string }) {
    const frame = useRef<HTMLIFrameElement>(null);
    const [height, setHeight] = useState<number | null>(null);
    function fit() {
        const doc = frame.current?.contentDocument;
        if (doc && height === null) setHeight(doc.documentElement.scrollHeight + FRAME_MARGIN_PX);
    }
    return (
        <>
            <div className="sh-paper">
                <iframe ref={frame} className="sh-frame" title={t.shTabPrint} sandbox="allow-same-origin allow-modals" srcDoc={html}
                    style={height === null ? undefined : { height: `${height}px` }} onLoad={fit} />
            </div>
            <div className="sh-actions">
                <button type="button" className="nw-btn primary" onClick={() => frame.current?.contentWindow?.print()}>{SH_ICON.printer}{t.shPrintNow}</button>
            </div>
        </>
    );
}

export function LabelPrintPane({ t, hidden, label }: { t: ShipmentsStrings; hidden: boolean; label: Loaded<string> }) {
    let body = <div className="spinner" role="status" />;
    if (label.failure) body = <LabelProblem t={t} failure={label.failure} />;
    else if (label.value !== null) body = <Receipt t={t} html={label.value} />;
    return (
        <div hidden={hidden}>
            <p className="api-lead">{t.shPrintLead}</p>
            <div id="sh-label-print">{body}</div>
        </div>
    );
}
