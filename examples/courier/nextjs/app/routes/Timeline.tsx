"use client";

// The "Línea de ruta": every stop in order, and the count — while the route is edited, in the order it
// will be saved (useRouteEdit), a stop still to visit dragged into place as in the admin. Which stops
// show their shipments is kept here, so a 15-second refresh never closes them. The progress of an
// active route is its own part (RouteProgress), above the editor's panels.

import { type DragEvent, useRef, useState } from "react";
import type { DrawnStop } from "./edit-logic";
import { isOpen } from "./edit-logic";
import type { EditStrings } from "./edit-strings";
import { clockTime, progress } from "./format";
import { RT_ICON } from "./icons";
import { type RowEdit, StopRow } from "./StopRow";
import type { RouteDetail } from "./types";
import type { EditModel } from "./useRouteEdit";
import type { RouteView } from "./view";

export function RouteProgress({ route, view }: { route: RouteDetail; view: RouteView }) {
    const { t } = view;
    if (route.status !== "active") return null;
    const { done, served, pct } = progress(route.stops);
    return (
        <div className="rt-progress">
            <div className="rt-progress-top">
                {RT_ICON.clock}<strong>{done}/{served}</strong>
                <span>· {t.rtStarted} {route.started_at ? clockTime(route.started_at, t.locale) : ""}</span>
            </div>
            <div className="rt-bar"><span style={{ width: `${pct}%` }} /></div>
        </div>
    );
}

interface TimelineProps {
    route: RouteDetail;
    view: RouteView;
    e: EditStrings;
    edit: EditModel;
}

export function Timeline({ route, view, e, edit }: TimelineProps) {
    const { t } = view;
    const [shipsOpen, setShipsOpen] = useState<ReadonlySet<string>>(new Set());
    const [overId, setOverId] = useState<string | null>(null);
    const dragging = useRef<string | null>(null);
    const editing = edit.editable && edit.base?.id === route.id;
    const live = route.status === "assigned" || route.status === "active";
    const stops: DrawnStop[] = editing ? edit.stops : route.stops;

    function toggleShips(key: string) {
        setShipsOpen((current) => {
            const next = new Set(current);
            if (next.has(key)) next.delete(key); else next.add(key);
            return next;
        });
    }
    const rowOf = (stop: DrawnStop, index: number): RowEdit => ({
        position: editing ? index + 1 : stop.sequence, editing, editable: editing && isOpen(stop),
        gap: !editing && live && !view.isDemo && isOpen(stop), over: overId === stop.id, newLabel: e.edNew, dragLabel: e.edDrag,
        onRemove: () => edit.remove(stop.id),
        onDragStart: (event: DragEvent<HTMLElement>) => {
            dragging.current = stop.id;
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", stop.id);
        },
        onDragEnd: () => { dragging.current = null; setOverId(null); },
    });
    const target = (event: DragEvent<HTMLElement>): string | null =>
        (event.target instanceof Element ? event.target.closest("[data-ed-stop]")?.getAttribute("data-ed-stop") : null) ?? null;

    return (
        <div id="rt-timeline" onDragOver={(event) => {
            if (!dragging.current) return;
            event.preventDefault();
            const over = target(event);
            setOverId(over && over !== dragging.current ? over : null);
        }} onDrop={(event) => {
            const id = dragging.current;
            dragging.current = null;
            setOverId(null);
            if (!id) return;
            event.preventDefault();
            edit.move(id, target(event));
        }}>
            <div className="rt-stops">
                {stops.map((stop, index) => {
                    const key = stop.id || String(stop.sequence);
                    return <StopRow key={key} stop={stop} row={rowOf(stop, index)} view={view}
                        shipsOpen={shipsOpen.has(key)} onToggleShips={() => toggleShips(key)} />;
                })}
            </div>
            {/* The count leaves out the return to the branch, as the admin's does. */}
            <div className="rt-foot">{t.rtStopsN(stops.filter((stop) => !stop.return_to_base).length)}</div>
        </div>
    );
}
