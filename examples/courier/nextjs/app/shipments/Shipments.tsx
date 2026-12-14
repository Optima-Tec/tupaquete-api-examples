"use client";

// The «Envíos» screen — the admin panel's «Búsqueda de envíos» on GET /v1/shipments: the exact
// search (tracking number or order_ref), the status chips, the date segment, the list as
// accordion cards and, on each, the printer that opens the receipt
// (GET /v1/shipments/{tracking_number}/label). It only ever calls our own Route Handlers.

import { useState } from "react";
import { ApiTools } from "../api-log/ApiTools";
import "../directory/directory.css";
import type { Lang } from "../directory/types";
import "../new-shipment/new-shipment.css";
import { FilterBar } from "./FilterBar";
import { SH_ICON } from "./icons";
import { LabelDialog } from "./LabelDialog";
import { Legend } from "./Legend";
import { ShipmentList } from "./ShipmentList";
import "./shipments.css";
import { SHIPMENTS } from "./strings";
import { useShipmentFilters } from "./useShipmentFilters";
import { useShipmentList } from "./useShipmentList";
import { DEMO_NOTICE } from "../demo-notice";

interface ShipmentsProps {
    lang: Lang;
    /** The server forwards the label (shipments:label in /api/status): the printers are live. */
    canLabel: boolean;
}

export function Shipments({ lang, canLabel }: ShipmentsProps) {
    const t = SHIPMENTS[lang];
    const controls = useShipmentFilters();
    const { filters } = controls;
    const list = useShipmentList(filters);
    const [printing, setPrinting] = useState<string | null>(null);
    return (
        <div className="sh-root">
            <p className="hint"><span>{t.shHint}</span> · <a onClick={() => controls.setDemo(true)}>{t.demoLink}</a></p>
            <ApiTools lang={lang} screen="shipments" isDemo={filters.isDemo} legend={<Legend t={t} />} />
            {filters.isDemo && (
                <p className="notice demo" style={{ marginTop: ".8rem" }}><strong>{t.shDemoBanner}</strong> · <a onClick={() => controls.setDemo(false)}>{t.shDemoBack}</a><br />{DEMO_NOTICE[lang]}</p>
            )}
            <section className="sh-section">
                <div className="sh-search">
                    {SH_ICON.search}
                    <input id="sh-q" type="search" autoComplete="off" placeholder={t.shSearch} value={controls.text}
                        onChange={(event) => controls.setText(event.target.value)} />
                </div>
                <FilterBar t={t} statuses={filters.statuses} range={filters.range} onStatus={controls.toggleStatus} onRange={controls.setRange} />
                <ShipmentList t={t} list={list} printable={canLabel && !filters.isDemo} onPrint={setPrinting} />
            </section>
            {printing && <LabelDialog lang={lang} trackingNumber={printing} onClose={() => setPrinting(null)} />}
        </div>
    );
}
