// The open row of the routes table: the "Línea de ruta" next to the map, with the driver's
// freshness chip on the map and a note under it. A spinner while the first answer comes,
// and the problem in words if it fails. An assigned route offers «Cambiar conductor»; an
// assigned or active one is its own editor, as in the admin: «Descartar» and «Guardar
// cambios» in the header, then what the last save said, the end card and «Disponibles».

import type { BuilderStrings } from "./builder-strings";
import { ChangeDriverButton, type DriverChangeView } from "./ChangeDriverButton";
import { EditAvailable } from "./EditAvailable";
import { EditEndCard } from "./EditEndCard";
import { EditHead } from "./EditHead";
import { EditNotices } from "./EditNotices";
import type { EditStrings } from "./edit-strings";
import { minutesAgo, problemText } from "./format";
import { RefreshButton } from "./RefreshButton";
import { RouteMap } from "./RouteMap";
import { RouteProgress, Timeline } from "./Timeline";
import type { RouteDetail } from "./types";
import type { EditAvailable as Available } from "./useEditAvailable";
import type { EditModel } from "./useRouteEdit";
import type { OpenRoute } from "./useRouteDetail";
import type { RouteView } from "./view";

/** "Andrea Solís · En línea · hace 1 min" over the map, with the freshness dot. */
function MapChip({ route, view }: { route: RouteDetail; view: RouteView }) {
    const { t } = view;
    const position = route.position;
    if (!position || !route.driver) return null;
    return (
        <div className="rt-map-chip">
            <span className={`rt-fresh ${position.freshness}`} />
            <span>
                <strong>{route.driver.name}</strong>{" "}
                <span className="soft">· {t.rtFreshness[position.freshness] ?? position.freshness} · {t.rtAgo(minutesAgo(position.recorded_at))}</span>
            </span>
        </div>
    );
}

/** Under the map: «Refrescar» while the route can still change, when it was read, and what the dot means. */
function MapNote({ route, view, fetchedAt, onRefresh }: { route: RouteDetail; view: RouteView; fetchedAt: Date | null; onRefresh: () => void }) {
    const { t } = view;
    const closed = route.status === "completed" || route.status === "cancelled";
    const tail = route.status !== "active" ? <span>{t.rtNoPosition}</span>
        : !route.position ? <span>{t.rtNoPositionYet}</span>
        : <span className="rt-legend-inline">{t.rtLegendFresh}</span>;
    return (
        <p className="rt-map-note">
            {!closed && !view.isDemo && <RefreshButton label={t.rtRefresh} waitTitle={t.rtRefreshWait} onRefresh={onRefresh} />}
            {!view.isDemo && fetchedAt && <span>{t.rtUpdated(fetchedAt.toLocaleTimeString(t.locale))}</span>}
            {tail}
        </p>
    );
}

/** What the editor shows, beside the route itself. */
export interface EditorView {
    e: EditStrings;
    b: BuilderStrings;
    edit: EditModel;
    available: Available;
}

/** Above the timeline: the editor's panels, or — once a save closed the route — only what it said. */
function EditPanels({ route, view, editor }: { route: RouteDetail; view: RouteView; editor: EditorView }) {
    const { e, b, edit, available } = editor;
    if (edit.base?.id !== route.id) return null;
    const notices = <EditNotices e={e} t={view.t} modes={b} edit={edit} />;
    if (!edit.editable) return notices;
    return <>{notices}<EditEndCard b={b} e={e} edit={edit} /><EditAvailable t={view.t} b={b} edit={edit} available={available} /></>;
}

export function RouteDetailPanel({ open, view, change, editor }: { open: OpenRoute; view: RouteView; change: DriverChangeView; editor: EditorView }) {
    const { t } = view;
    if (open.loading) return <div className="spinner" role="status" />;
    if (open.error) {
        return (
            <div className="rt-empty">
                {problemText(t, open.error)}
                {open.error.problem?.request_id && <div className="rid">request_id: {open.error.problem.request_id}</div>}
            </div>
        );
    }
    const route = open.detail;
    if (!route) return null;
    const closed = route.status === "completed" || route.status === "cancelled";
    return (
        <div className="rt-detail">
            <div className="rt-box">
                <div className="rt-box-head">
                    <span className={`dot${closed ? " done" : ""}`} /><h4>{t.rtLine}</h4><span className="grow" />
                    {route.status === "assigned" && <ChangeDriverButton route={route} view={view} change={change} />}
                    <EditHead e={editor.e} edit={editor.edit} />
                </div>
                <RouteProgress route={route} view={view} />
                <EditPanels route={route} view={view} editor={editor} />
                <Timeline key={route.id} route={route} view={view} e={editor.e} edit={editor.edit} />
            </div>
            <div>
                <div className="rt-map-wrap">
                    <RouteMap key={route.id} route={route} vehicle={view.vehicleOf(route.driver?.id)} />
                    <MapChip route={route} view={view} />
                </div>
                <MapNote route={route} view={view} fetchedAt={open.fetchedAt} onRefresh={open.refresh} />
            </div>
        </div>
    );
}
