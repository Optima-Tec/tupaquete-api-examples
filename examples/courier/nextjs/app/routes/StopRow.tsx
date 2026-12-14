// One stop of the "Línea de ruta": status icon, sequence badge, address with its type chip,
// the second line of facts, and the stop's buttons — "Ver envíos" works, "Corregir ubicación" is a
// gap, and «−» takes a stop still to visit off the route while it is edited: dashed where
// the server does not forward the edit, absent on a stop done and on the return.

import type { DragEvent } from "react";
import { RB_ICON } from "./builder-icons";
import type { DrawnStop } from "./edit-logic";
import { clockTime, seqClass, stopKind } from "./format";
import { gapTitle } from "./gaps";
import { RT_ICON } from "./icons";
import type { RouteStop } from "./types";
import type { RouteView } from "./view";

/** Where a row sits and what the editor may do with it. */
export interface RowEdit {
    /** Its place once saved — the API's sequence until the route is edited. */
    position: number;
    /** The route is being edited: every row gets the grip column. */
    editing: boolean;
    /** A stop still to visit: it moves and it can be taken off. */
    editable: boolean;
    /** The server does not forward the edit: «−» is drawn as a gap. */
    gap: boolean;
    over: boolean;
    newLabel: string;
    dragLabel: string;
    onRemove: () => void;
    onDragStart: (event: DragEvent<HTMLElement>) => void;
    onDragEnd: () => void;
}

function StatusIcon({ stop }: { stop: RouteStop }) {
    if (stop.status === "completed") return RT_ICON.checkCircle;
    if (stop.status === "failed") return RT_ICON.xCircle;
    if (stop.status === "cancelled") return RT_ICON.ban;
    if (stop.is_current) return <><span className="now-halo" /><span className="now" /></>;
    return RT_ICON.circle;
}

/** The second line: detail, status, done time, failure, window, ×N, and the Foto/PIN flags. */
function StopFacts({ stop, view, newLabel }: { stop: RouteStop; view: RouteView; newLabel: string }) {
    const { t } = view;
    const doneAt = stop.actions.map((a) => a.completed_at).filter((at): at is string => Boolean(at)).sort().at(-1);
    const failure = stop.actions.find((a) => a.failure_reason)?.failure_reason;
    return (
        <div className="rt-l2">
            {stop.address_detail && <span className="detail">{stop.address_detail}</span>}
            <span className={`rt-mini ${stop.status}`}>{t.rtStopStatus[stop.status] ?? stop.status}</span>
            {doneAt && stop.status === "completed" && <span className="rt-done-time">{RT_ICON.check}{clockTime(doneAt, t.locale)}</span>}
            {failure && <span className="rt-fail">{t.rtFailure[failure] ?? failure}</span>}
            {stop.window_start && stop.window_end && (
                <span className="rt-mini window" title={t.rtWindowTitle}>
                    {RT_ICON.clock}{clockTime(stop.window_start, t.locale)}–{clockTime(stop.window_end, t.locale)}
                </span>
            )}
            {stop.actions.length > 1 && <span className="rt-mini count">×{stop.actions.length}</span>}
            {stop.pod_required && <span className="rt-mini flag" title={t.rtPodTitle}>{t.rtPod}</span>}
            {stop.pin_required && <span className="rt-mini flag" title={t.rtPinTitle}>{t.rtPin}</span>}
            {newLabel && <span className="rt-mini new">{newLabel}</span>}
        </div>
    );
}

/** The stop's shipments, one per action, each with a link to track it. */
function StopShipments({ stop, view }: { stop: RouteStop; view: RouteView }) {
    const { t } = view;
    return (
        <div className="rt-ships">
            {stop.actions.map((action, index) => (
                <div className="rt-ship" key={`${action.type}-${action.tracking_number ?? index}`}>
                    <span className={`rt-chip ${action.type}`}>{t.rtType[action.type] ?? action.type}</span>
                    <code>{action.tracking_number ?? "—"}</code>
                    <span className={`rt-mini ${action.status}`}>{t.rtStopStatus[action.status] ?? action.status}</span>
                    {action.completed_at && <span className="rt-done-time">{RT_ICON.check}{clockTime(action.completed_at, t.locale)}</span>}
                    {action.failure_reason && <span className="rt-fail">{t.rtFailure[action.failure_reason] ?? action.failure_reason}</span>}
                    {action.tracking_number && !view.isDemo && (
                        <a onClick={() => view.onTrack(action.tracking_number as string)}>{t.rtTrack} →</a>
                    )}
                </div>
            ))}
        </div>
    );
}

function RemoveButton({ view, row }: { view: RouteView; row: RowEdit }) {
    const { t } = view;
    if (row.editable) return <button type="button" className="rt-round danger" title={t.rtRemoveStop} aria-label={t.rtRemoveStop} onClick={row.onRemove}>{RT_ICON.minus}</button>;
    if (row.gap) return <button type="button" className="rt-round danger rt-gap" disabled title={`${t.rtRemoveStop} — ${gapTitle(t, "editStops")}`}>{RT_ICON.minus}</button>;
    return null;
}

interface StopRowProps {
    stop: DrawnStop;
    row: RowEdit;
    view: RouteView;
    shipsOpen: boolean;
    onToggleShips: () => void;
}

export function StopRow({ stop, row, view, shipsOpen, onToggleShips }: StopRowProps) {
    const { t } = view;
    const kind = stopKind(stop);
    const classes = `rt-stop ${kind}${row.editable ? " ed-drag" : ""}${stop.added ? " ed-added" : ""}${row.over ? " ed-over" : ""}`;
    return (
        <>
            <div className={classes} data-ed-stop={row.editable ? stop.id : undefined} draggable={row.editable}
                onDragStart={row.editable ? row.onDragStart : undefined} onDragEnd={row.editable ? row.onDragEnd : undefined}>
                {row.editing && <span className={`ed-grip${row.editable ? "" : " off"}`} title={row.editable ? row.dragLabel : undefined} aria-hidden="true">{RB_ICON.grip}</span>}
                <span className="rt-stop-icon"><StatusIcon stop={stop} /></span>
                <span className={`rt-seq ${seqClass(stop)}`}>{kind === "return" ? RT_ICON.home : row.position}</span>
                <div className="rt-stop-main">
                    <div className="rt-l1">
                        <span className="rt-addr" title={stop.address_text}>{stop.address_text}</span>
                        <span className={`rt-chip ${kind}`}>{t.rtType[kind]}</span>
                    </div>
                    <StopFacts stop={stop} view={view} newLabel={stop.added ? row.newLabel : ""} />
                </div>
                <div className="rt-stop-btns">
                    <button type="button" className={`rt-round${shipsOpen ? " on" : ""}`} title={t.rtShowShipments}
                        disabled={!stop.actions.length} onClick={onToggleShips}>{RT_ICON.package}</button>
                    <RemoveButton view={view} row={row} />
                </div>
            </div>
            {shipsOpen && <StopShipments stop={stop} view={view} />}
        </>
    );
}
