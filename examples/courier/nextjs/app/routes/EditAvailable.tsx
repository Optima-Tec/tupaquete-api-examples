"use client";

// «Disponibles (acciones pendientes)» inside the route, as the admin's accordion: the stops of the key's
// branch no live route holds, each a card whose «+» (or a click, or Enter) adds it to the end of the
// stops still to visit — the return to the branch stays last.

import { type KeyboardEvent, useState } from "react";
import type { BuilderStrings } from "./builder-strings";
import { RT_ICON } from "./icons";
import type { RouteStrings } from "./strings";
import type { AvailableStop } from "./types";
import type { EditAvailable as Available } from "./useEditAvailable";
import type { EditModel } from "./useRouteEdit";

const MAX_STOPS = 25;

function Card({ t, b, stop, full, onAdd }: { t: RouteStrings; b: BuilderStrings; stop: AvailableStop; full: boolean; onAdd: () => void }) {
    const kind = stop.has_pickup ? "pickup" : "dropoff";
    const add = () => { if (!full) onAdd(); };
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        add();
    }
    return (
        <div className={`rb-stop ${kind}${full ? " off" : ""}`} role="button" tabIndex={0} aria-disabled={full}
            aria-label={`${b.rbAdd}: ${stop.address_text}`} onClick={add} onKeyDown={onKeyDown}>
            <div className="rb-stop-main">
                {(stop.contact_name || stop.contact_phone) && (
                    <div className="rb-line"><strong>{stop.contact_name ?? ""}</strong>{stop.contact_phone && <span className="rb-phone">{stop.contact_phone}</span>}</div>
                )}
                <div className="rb-line where">
                    {RT_ICON.mapPin}<span title={stop.address_text}>{stop.address_text}</span><span className={`rb-type ${kind}`}>{t.rtType[kind]}</span>
                </div>
                {stop.address_detail && <div className="rb-detail">{stop.address_detail}</div>}
                <div className="rb-chips">
                    {stop.actions.map((action, index) => <span key={index} className="rb-chip" title={t.rtType[action.type] ?? action.type}>#{action.tracking_number}</span>)}
                </div>
            </div>
            <span className="rb-add" aria-hidden="true">{RT_ICON.plus}</span>
        </div>
    );
}

export function EditAvailable({ t, b, edit, available }: { t: RouteStrings; b: BuilderStrings; edit: EditModel; available: Available }) {
    const [open, setOpen] = useState(false);
    const rows = available.rows.filter((stop) => !edit.buffer.open.includes(stop.id));
    const full = edit.buffer.open.length >= MAX_STOPS;
    return (
        <div className="ed-avail">
            <button type="button" className="ed-avail-toggle" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
                <span className="lbl">{b.rbAvailable}{available.loaded && !available.error && <span className="pill">{rows.length}{available.hasMore ? "+" : ""}</span>}</span>
                {open ? RT_ICON.chevUp : RT_ICON.chevDown}
            </button>
            {open && (
                <div className="ed-avail-grid">
                    {rows.map((stop) => <Card key={stop.id} t={t} b={b} stop={stop} full={full} onAdd={() => edit.add(stop)} />)}
                    {available.loading && <div className="spinner" role="status" />}
                    {available.loaded && !available.loading && !rows.length && !available.error && <div className="rb-box-empty"><span>{b.rbAllTaken}</span></div>}
                </div>
            )}
            {open && full && <p className="rb-note warn">{b.rbMaxStops(MAX_STOPS)}</p>}
        </div>
    );
}
