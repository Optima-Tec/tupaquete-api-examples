"use client";

// «Aprobar ruta» put together: the builder's state (builder-state.ts), the search, the available
// stops, the drag and drop, and the two POSTs (builder-requests.ts). The card and its parts only
// draw what this answers and call what it offers.

import { useReducer } from "react";
import { collects, plannedOf, stopLabel } from "./builder-logic";
import { runCreate, runPreview, withheldAgain } from "./builder-requests";
import { BUILDER_START, type BuilderState, builderReducer } from "./builder-state";
import type { Driver, EndMode } from "./types";
import { type AvailableStopsView, useAvailableStops } from "./useAvailableStops";
import { type DebouncedSearch, useDebouncedSearch } from "./useDebouncedSearch";
import { type DropBox, type StopDrag, type StopDragging, useStopDrag } from "./useStopDrag";

interface RouteBuilderOptions {
    /** GET /v1/drivers (or the sample data's): the select offers the active ones. */
    drivers: Driver[];
    isDemo: boolean;
    /** A route was created: reload the live list and open it. */
    onCreated: (routeId: string) => void;
}

export interface RouteBuilderModel {
    state: BuilderState;
    drivers: Driver[];
    search: DebouncedSearch;
    available: AvailableStopsView;
    drag: StopDragging;
    setDriver: (id: string) => void;
    add: (id: string) => void;
    remove: (id: string) => void;
    setEndMode: (mode: EndMode) => void;
    /** The switch: send the end chosen even with a pickup, and show how the API corrects it. */
    setAnyEnd: (on: boolean) => void;
    setFinalStop: (id: string) => void;
    optimize: () => void;
    approve: () => void;
    /** The refusal said a stop was taken: forget it and ask for the available stops again. */
    reloadStops: () => void;
}

export function useRouteBuilder({ drivers, isDemo, onCreated }: RouteBuilderOptions): RouteBuilderModel {
    const [state, dispatch] = useReducer(builderReducer, BUILDER_START);
    const search = useDebouncedSearch();
    // The merchant pickups chosen are the list's `planned`: the API lists the deliveries waiting on them.
    const planned = plannedOf(state.selected);
    const available = useAvailableStops(Boolean(state.driverId), search.q, planned, isDemo);
    const driverOf = (id: string) => drivers.find((d) => d.id === id) ?? null;
    // A merchant pickup left the route: its deliveries are withheld again. Each chosen delivery of that
    // merchant is asked for by its tracking number under the new planned set (one small call each); one
    // the API no longer answers leaves the route, and the person is told.
    function remove(id: string) {
        const stop = state.selected.find((s) => s.id === id);
        dispatch({ type: "remove", id });
        if (!stop || !collects(stop)) return;
        const rest = state.selected.filter((s) => s.id !== id);
        void withheldAgain(stop, rest, plannedOf(rest), isDemo).then((ids) => {
            if (ids.length) dispatch({ type: "dropped", ids, pickup: stopLabel(stop) });
        });
    }

    function add(id: string, before: string | null = null) {
        const stop = available.rows.find((s) => s.id === id);
        if (stop) dispatch({ type: "add", stop, before });
    }
    function onDrop(drag: StopDrag, box: DropBox, targetId: string | null) {
        if (box === "available") {
            if (drag.kind === "move") remove(drag.id);
        } else if (drag.kind === "add") add(drag.id, targetId);
        else dispatch({ type: "move", id: drag.id, targetId });
    }
    function setDriver(id: string) {
        const before = driverOf(state.driverId);
        const after = driverOf(id);
        dispatch({ type: "driver", id, branchChanged: Boolean(before && after && before.branch_id !== after.branch_id) });
    }
    const drag = useStopDrag(onDrop);
    function created(routeId: string) {
        search.clear();
        available.reset();
        onCreated(routeId);
    }

    return {
        state, search, available, drivers: drivers.filter((d) => d.active), drag,
        setDriver, add: (id) => add(id),
        remove,
        setEndMode: (mode) => dispatch({ type: "endMode", mode }),
        setAnyEnd: (on) => dispatch({ type: "anyEnd", on }),
        setFinalStop: (id) => dispatch({ type: "finalStop", id }),
        optimize: () => void runPreview(state, isDemo, dispatch),
        approve: () => void runCreate(state, { isDemo, driverName: driverOf(state.driverId)?.name ?? "", dispatch, onCreated: created }),
        reloadStops: () => { dispatch({ type: "problem", problem: null }); available.reload(); },
    };
}
