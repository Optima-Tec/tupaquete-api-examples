// One row of the routes table, as the admin draws it: the expand button, the driver with the
// vehicle, the progress and times, the status (with the pause while the open route is paused),
// and the expanded row under it.

import type { ReactNode } from "react";
import { clockTime, shortDate } from "./format";
import { RT_ICON } from "./icons";
import { VEHICLE_GLYPH } from "./markers";
import type { RouteDetail, RouteSummary } from "./types";
import type { RouteView } from "./view";

function VehicleIcon({ driverId, view }: { driverId: string; view: RouteView }) {
    const vehicle = view.vehicleOf(driverId);
    const glyph = vehicle ? VEHICLE_GLYPH[vehicle] : undefined;
    // Static, trusted markup from markers.ts — the same glyph the map's marker carries.
    return glyph ? <span title={view.t.rtVehicle[vehicle as string] ?? vehicle ?? ""} dangerouslySetInnerHTML={{ __html: glyph }} /> : null;
}

/** "3/5 · Creada 25 sept., 14:05 · Iniciada 15:05" — what the admin writes under the driver. */
function subLine(route: RouteSummary, view: RouteView): string[] {
    const { t } = view;
    const parts = [route.status === "assigned" ? t.rtStopsN(route.stops_total) : `${route.stops_done}/${route.stops_total}`];
    parts.push(`${t.rtCreated} ${shortDate(route.created_at, t.locale)}`);
    if (route.started_at) parts.push(`${t.rtStarted} ${clockTime(route.started_at, t.locale)}`);
    if (route.completed_at) parts.push(`${t.rtClosed} ${shortDate(route.completed_at, t.locale)}`);
    return parts;
}

interface RouteRowProps {
    route: RouteSummary;
    view: RouteView;
    /** The open route's answer, when this row is the open one — for the pause chip. */
    detail: RouteDetail | null;
    open: boolean;
    onToggle: () => void;
    /** The expanded row's content. */
    children: ReactNode;
}

export function RouteRow({ route, view, detail, open, onToggle, children }: RouteRowProps) {
    const { t } = view;
    const paused = open && detail?.id === route.id && detail.paused_at ? detail : null;
    return (
        <>
            <tr className={`rt-row${open ? " open" : ""}`}
                onClick={(event) => { if (!(event.target as HTMLElement).closest("button:disabled")) onToggle(); }}>
                <td><div className="rt-route">
                    <button type="button" className="rt-expand" aria-expanded={open}>{open ? RT_ICON.chevUp : RT_ICON.chevDown}</button>
                    <div style={{ minWidth: 0 }}>
                        <div className="rt-name">
                            {route.driver ? <>{route.driver.name}<VehicleIcon driverId={route.driver.id} view={view} /></> : <span className="none">{t.rtNoDriver}</span>}
                        </div>
                        <div className="rt-sub">
                            {subLine(route, view).flatMap((part, index) => [
                                ...(index ? [<span key={`sep-${index}`} className="sep">·</span>] : []),
                                <span key={`part-${index}`}>{part}</span>,
                            ])}
                        </div>
                    </div>
                </div></td>
                <td className="status">
                    <span className={`rt-status ${route.status}`}>{t.rtStatus[route.status] ?? route.status}</span>
                    {paused && (
                        <span className="rt-status paused">
                            {t.rtPaused[paused.pause_reason ?? ""] ?? t.rtPaused.manual} · {shortDate(paused.paused_at as string, t.locale)}
                        </span>
                    )}
                </td>
            </tr>
            {open && <tr><td colSpan={2} className="rt-detail-cell">{children}</td></tr>}
        </>
    );
}
