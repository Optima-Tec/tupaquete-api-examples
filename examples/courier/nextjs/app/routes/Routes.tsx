"use client";

// The routes demo — the admin panel's "Rutas" section on top of GET /v1/routes,
// GET /v1/routes/{id} and GET /v1/drivers (courier keys, shipments:read): the live routes in
// a table with expandable rows, the closed ones in a history below, and per route the
// "Línea de ruta" next to a map. Above the table, «Aprobar ruta» (RouteBuilder) builds new
// routes where the server forwards the route-building calls; an assigned route's «Cambiar
// conductor» (ChangeDriverDialog) changes its driver where PUT /v1/routes/{id}/driver is. An
// assigned or active route is edited in its own detail where PUT /v1/routes/{id}/stops and /end
// are forwarded (useRouteEdit). It only ever calls our own Route Handlers.

import { useCallback, useEffect, useState } from "react";
import { ApiTools } from "../api-log/ApiTools";
import "../directory/directory.css";
import "./routes.css";
import "./driver-change.css";
import "./edit.css";
import { BUILDER } from "./builder-strings";
import { EditAskDialog } from "./EditAskDialog";
import { EDIT } from "./edit-strings";
import type { Lang } from "../directory/types";
import { ChangeDriverDialog } from "./ChangeDriverDialog";
import { demoRoutes, type RoutesDemo } from "./demo";
import { plannedOfRoute } from "./edit-logic";
import { DRIVER_CHANGE } from "./driver-change-strings";
import { DriverFilter } from "./DriverFilter";
import { GapButton } from "./GapButton";
import { RT_ICON } from "./icons";
import { Legend } from "./Legend";
import { RouteBuilder } from "./RouteBuilder";
import { RouteDetailPanel } from "./RouteDetailPanel";
import { RouteTable } from "./RouteTable";
import { ROUTES } from "./strings";
import type { RouteDetail, RouteSummary } from "./types";
import { useDriverChange } from "./useDriverChange";
import { useEditAvailable } from "./useEditAvailable";
import { useDrivers } from "./useDrivers";
import { useRouteDetail } from "./useRouteDetail";
import { useRouteEdit } from "./useRouteEdit";
import { staticList, useRouteList } from "./useRouteList";
import type { RouteView } from "./view";
import { DEMO_NOTICE } from "../demo-notice";

interface RoutesProps {
    lang: Lang;
    /** The server forwards GET /v1/drivers (its "drivers" demo): the filter and the vehicles light up. */
    canDrivers: boolean;
    /** The server forwards the three route-building calls (its "routes:build" demo): «Aprobar ruta» shows. */
    canBuild: boolean;
    /** The server forwards PUT /v1/routes/{id}/driver (its "routes:driver" demo): «Cambiar conductor» goes live. */
    canChangeDriver: boolean;
    /** The server forwards PUT /v1/routes/{id}/stops and /end (its "routes:edit" demo): the route's detail is an editor. */
    canEdit: boolean;
    /** Open the tracking view on one of a stop's shipments. */
    onTrack: (trackingNumber: string) => void;
}

export function Routes({ lang, canDrivers, canBuild, canChangeDriver, canEdit, onTrack }: RoutesProps) {
    const t = ROUTES[lang];
    const [demo, setDemo] = useState<RoutesDemo | null>(null);
    const [driverId, setDriverId] = useState("");
    const [openId, setOpenId] = useState<string | null>(null);
    const [historyOpen, setHistoryOpen] = useState(false);
    const realDrivers = useDrivers(canDrivers);
    const liveList = useRouteList("live", driverId, !demo);
    const historyList = useRouteList("history", driverId, !demo && historyOpen);
    const open = useRouteDetail(openId, demo?.details ?? null);
    const driverChange = useDriverChange((id) => {
        liveList.reload();
        if (openId === id) open.refresh(); else setOpenId(id);
    });
    const change = { rd: DRIVER_CHANGE[lang], canChange: canChangeDriver, model: driverChange };
    const live = open.detail?.status === "assigned" || open.detail?.status === "active";
    const editable = live && (canEdit || Boolean(demo));
    const [planned, setPlanned] = useState("");
    const available = useEditAvailable(editable, Boolean(demo), planned);
    const { replace } = open;
    const { patch } = liveList;
    const onRoute = useCallback((route: RouteDetail) => { replace(route); patch(route); }, [replace, patch]);
    const edit = useRouteEdit(open.detail, { e: EDIT[lang], editable, isDemo: Boolean(demo), available, onRoute });
    // The route's open stops, as the list's `planned` — only the merchant pickups among them matter.
    const plannedNow = plannedOfRoute(edit.stops, edit.buffer.open);
    useEffect(() => { setPlanned(plannedNow); }, [plannedNow]);
    const editor = { e: EDIT[lang], b: BUILDER[lang], edit, available };
    const changing = driverChange.routeId && open.detail?.id === driverChange.routeId ? open.detail : null;

    const drivers = demo ? demo.drivers : realDrivers;
    const byDriver = (row: RouteSummary) => !driverId || row.driver?.id === driverId;
    const liveRows = demo ? staticList(demo.live.filter(byDriver)) : liveList;
    const history = demo ? staticList(demo.history.filter(byDriver)) : historyList;
    const view: RouteView = {
        t, isDemo: Boolean(demo), onTrack,
        vehicleOf: (id) => drivers.find((d) => d.id === id)?.vehicle_type ?? null,
    };
    const activeCount = liveRows.rows.filter((r) => r.status === "active").length;

    function enterDemo() {
        const sample = demoRoutes();
        setDemo(sample);
        setDriverId("");
        setOpenId(sample.live[1].id);
    }
    function leaveDemo() {
        setDemo(null);
        setDriverId("");
        setOpenId(null);
        liveList.reload();
        historyList.reload();
    }
    function refresh() {
        if (demo) return;
        liveList.reload();
        if (historyOpen) historyList.reload();
        if (openId) open.refresh();
    }
    // A refreshed route whose status no longer matches its row (the driver started it, or it
    // closed) reloads the lists — one extra call, only then: row and detail tell the same story.
    const detailStatus = open.detail?.status ?? null;
    const detailId = open.detail?.id ?? null;
    const { reload: reloadLive } = liveList;
    const { reload: reloadHistory } = historyList;
    useEffect(() => {
        if (demo || !detailId || !detailStatus) return;
        const row = liveList.rows.find((r) => r.id === detailId) ?? historyList.rows.find((r) => r.id === detailId);
        if (!row || row.status === detailStatus) return;
        reloadLive();
        if (historyOpen) reloadHistory();
        // Only a change of the detail should trigger it, never the lists it reloads.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [demo, detailId, detailStatus, historyOpen, reloadLive, reloadHistory]);
    const toggle = (id: string) => setOpenId((current) => (current === id ? null : id));
    /** A route was just created: the live list again, with the new one open. */
    function onCreated(id: string) {
        liveList.reload();
        setOpenId(id);
    }
    const table = (list: typeof liveRows, emptyText: string) => (
        <RouteTable list={list} emptyText={emptyText} view={view} openId={openId} openDetail={open.detail}
            expanded={<RouteDetailPanel open={open} view={view} change={change} editor={editor} />} onToggle={toggle} />
    );

    return (
        <div className="rt-root">
            <p className="hint">{t.rtHint} · <a onClick={enterDemo}>{t.demoLink}</a></p>
            <ApiTools lang={lang} screen="routes" isDemo={Boolean(demo)} legend={<Legend t={t} />} />
            {demo && <p className="notice demo"><strong>{t.rtDemoBanner}</strong> · <a onClick={leaveDemo}>{t.rtDemoBack}</a><br />{DEMO_NOTICE[lang]}</p>}
            {canBuild && (
                <RouteBuilder key={demo ? "demo" : "live"} lang={lang} drivers={drivers} isDemo={Boolean(demo)}
                    onCreated={onCreated} onOpen={(id) => setOpenId(id)} />
            )}
            <section className="rt-card">
                <div className="rt-card-head">
                    <h2>{t.routesApiName}</h2>
                    <span className="rt-pill blue">{t.rtActiveCount(activeCount)}</span>
                    <span className="grow" />
                    <DriverFilter t={t} drivers={drivers} value={driverId} onChange={(id) => { setDriverId(id); setOpenId(null); }} />
                    <button type="button" className="rt-btn icon" title={t.rtRetry} onClick={refresh}>{RT_ICON.refresh}</button>
                    {!canBuild && <GapButton t={t} gap="create" tone="primary" icon={RT_ICON.plus} label={t.rtBtnCreate} />}
                </div>
                {table(liveRows, t.rtEmpty)}
            </section>
            <section className="rt-card">
                <div className="rt-card-head toggle" onClick={() => setHistoryOpen((v) => !v)}>
                    <span className="hist-icon">{RT_ICON.history}</span>
                    <h2>{t.rtHistory}</h2>
                    {history.loaded && <span className="rt-pill slate">{history.rows.length}{history.hasMore ? "+" : ""}</span>}
                    <span className="grow" />
                    <span className="chev">{historyOpen ? RT_ICON.chevUp : RT_ICON.chevDown}</span>
                </div>
                {historyOpen && table(history, t.rtHistoryEmpty)}
            </section>
            <EditAskDialog lang={lang} e={EDIT[lang]} edit={edit} />
            {changing && (
                <ChangeDriverDialog key={changing.id} lang={lang} t={t} rd={change.rd} route={changing} drivers={realDrivers} model={driverChange} />
            )}
        </div>
    );
}
