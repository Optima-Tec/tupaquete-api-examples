"use client";

// One shipment's receipt — GET /v1/shipments/{tracking_number}/label — in a popup with two tabs:
// the courier's printable receipt first (format=html, asked for as the popup opens), and the
// data to lay out your own (the default JSON, asked for the first time its tab is picked). That
// tab carries data-api-action: a click inside the popup is chrome, but that one asks the API.

import { useState } from "react";
import { ApiModal } from "../api-log/ApiModal";
import { API_LOG } from "../api-log/strings";
import type { Lang } from "../directory/types";
import "../new-shipment/new-shipment.css";
import { LabelDataPane } from "./LabelDataPane";
import { LabelPrintPane } from "./LabelPrintPane";
import "./shipments.css";
import { SHIPMENTS } from "./strings";
import { useLabelData, useLabelHtml } from "./useLabel";

type LabelTab = "print" | "data";

interface LabelDialogProps {
    lang: Lang;
    trackingNumber: string;
    onClose: () => void;
}

export function LabelDialog({ lang, trackingNumber, onClose }: LabelDialogProps) {
    const t = SHIPMENTS[lang];
    const [tab, setTab] = useState<LabelTab>("print");
    const [dataSeen, setDataSeen] = useState(false);
    const html = useLabelHtml(trackingNumber);
    const data = useLabelData(trackingNumber, dataSeen);
    function pick(next: LabelTab) {
        setTab(next);
        if (next === "data") setDataSeen(true);
    }
    const tabButton = (value: LabelTab, text: string) => (
        <button type="button" role="tab" className={tab === value ? "on" : ""} aria-selected={tab === value}
            data-api-action={value === "data" ? "" : undefined} onClick={() => pick(value)}>{text}</button>
    );
    return (
        <ApiModal title={t.shLabelTitle(trackingNumber)} closeLabel={API_LOG[lang].close} onClose={onClose}>
            <div className="sh-tabs" role="tablist">
                {tabButton("print", t.shTabPrint)}
                {tabButton("data", t.shTabData)}
            </div>
            <LabelPrintPane t={t} hidden={tab !== "print"} label={html} />
            <LabelDataPane t={t} api={API_LOG[lang]} hidden={tab !== "data"} label={data} />
        </ApiModal>
    );
}
