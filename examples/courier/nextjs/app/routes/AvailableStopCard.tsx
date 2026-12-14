// One available stop: its contact with the phone, the address with the stop's type, the
// address detail, one chip per waiting package — the search term marked — and, on a merchant
// pickup, the deliveries it unlocks (`withheld_deliveries`). A click, Enter
// or the «+» adds it to the route; it can also be dragged onto the right column.

import type { DragEvent, KeyboardEvent } from "react";
import { builderKind, RB_MAX_STOPS } from "./builder-logic";
import type { BuilderView } from "./builder-view";
import { RT_ICON } from "./icons";
import { Marked } from "./Marked";
import type { AvailableStop } from "./types";

interface AvailableStopCardProps {
    view: BuilderView;
    stop: AvailableStop;
    q: string;
    /** The route already has the most stops it can take. */
    full: boolean;
    onAdd: (id: string) => void;
    onDragStart: (event: DragEvent<HTMLElement>) => void;
    onDragEnd: () => void;
}

export function AvailableStopCard({ view, stop, q, full, onAdd, onDragStart, onDragEnd }: AvailableStopCardProps) {
    const { t, b } = view;
    const kind = builderKind(stop);
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        onAdd(stop.id);
    }
    return (
        <div className={`rb-stop ${kind}`} draggable tabIndex={0} onClick={() => onAdd(stop.id)} onKeyDown={onKeyDown}
            onDragStart={onDragStart} onDragEnd={onDragEnd}>
            <div className="rb-stop-main">
                <div className="rb-line">
                    <strong><Marked text={stop.contact_name ?? "—"} q={q} /></strong>
                    {stop.contact_phone && <span className="rb-phone"><Marked text={stop.contact_phone} q={q} /></span>}
                </div>
                <div className="rb-line where">
                    {RT_ICON.mapPin}<span title={stop.address_text}><Marked text={stop.address_text} q={q} /></span>
                    <span className={`rb-type ${kind}`}>{t.rtType[kind]}</span>
                </div>
                {stop.address_detail && <div className="rb-detail">{stop.address_detail}</div>}
                <div className="rb-chips">
                    {stop.actions.map((action, index) => (
                        <span key={index} className="rb-chip" title={t.rtType[action.type] ?? action.type}>
                            #<Marked text={String(action.tracking_number ?? "")} q={q} />
                        </span>
                    ))}
                    {stop.withheld_deliveries > 0 && (
                        <span className="rb-chip unlocks" title={b.rbUnlocksHint(stop.withheld_deliveries)}>{b.rbUnlocks(stop.withheld_deliveries)}</span>
                    )}
                </div>
            </div>
            <button type="button" className="rb-add" aria-label={b.rbAdd} title={full ? b.rbMaxStops(RB_MAX_STOPS) : b.rbAdd} disabled={full}>
                {RT_ICON.plus}
            </button>
        </div>
    );
}
