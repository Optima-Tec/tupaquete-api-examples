"use client";

// «Aprobar ruta» — the admin's route builder card, on top of GET /v1/routes/available-stops,
// POST /v1/routes/preview and POST /v1/routes (courier keys). Pick the driver, take stops from
// the available list (a click or a drag), put them in order (drag them, or «Optimizar», which
// asks the API for the order), choose how the route ends and approve it. It sits on the routes
// screen above the "Rutas" table, only on a server that forwards those calls (routes:build).

import "../new-shipment/new-shipment.css";
import "./builder.css";
import type { Lang } from "../directory/types";
import { BuilderHead } from "./BuilderHead";
import { RB_ICON } from "./builder-icons";
import { BUILDER } from "./builder-strings";
import type { BuilderView } from "./builder-view";
import { BuilderMain } from "./BuilderMain";
import { ROUTES } from "./strings";
import type { Driver } from "./types";
import { useRouteBuilder } from "./useRouteBuilder";

interface RouteBuilderProps {
    lang: Lang;
    /** The routes screen's drivers — GET /v1/drivers, or the sample data's. */
    drivers: Driver[];
    /** The sample data is on screen: its own stops, and nothing is sent. */
    isDemo: boolean;
    /** A route was created: reload the live list and open it. */
    onCreated: (routeId: string) => void;
    /** «Ver la ruta →»: open that route in the table (it is usually open already: never a toggle). */
    onOpen: (routeId: string) => void;
}

export function RouteBuilder({ lang, drivers, isDemo, onCreated, onOpen }: RouteBuilderProps) {
    const view: BuilderView = { t: ROUTES[lang], b: BUILDER[lang], isDemo };
    const builder = useRouteBuilder({ drivers, isDemo, onCreated });
    const { b } = view;
    return (
        <section className="rt-card rb-card">
            <BuilderHead view={view} builder={builder} />
            <div className="rb-body">
                <label className="rb-label" htmlFor="rb-search">{b.rbSearchLabel}</label>
                <div className="rb-search">
                    {RB_ICON.search}
                    <input id="rb-search" type="search" autoComplete="off" placeholder={b.rbSearchPlaceholder}
                        disabled={!builder.state.driverId} value={builder.search.text}
                        onChange={(event) => builder.search.setText(event.target.value)} />
                </div>
                <BuilderMain view={view} builder={builder} onOpen={onOpen} />
            </div>
        </section>
    );
}
