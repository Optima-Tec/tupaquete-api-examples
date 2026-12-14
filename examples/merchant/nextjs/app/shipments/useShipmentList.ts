"use client";

// The list of GET /v1/shipments under the screen's filters: the first page whenever a filter
// changes, «Cargar más» with the page's cursor (a cursor only works under the filters it was
// issued with), and which cards are open. Every reload starts a new generation; an answer
// from an older one is dropped, so a slow page never lands on top of the newer list.

import { useCallback, useEffect, useRef, useState } from "react";
import { asFailure, listShipments } from "./api";
import { demoPage } from "./demo";
import { pageQuery, type ShipmentFilters } from "./query";
import type { FetchFailure, Shipment, ShipmentPage } from "./types";

interface ListState {
    rows: Shipment[];
    cursor: string | null;
    hasMore: boolean;
    loading: boolean;
    /** A first answer arrived (the count line and the empty state wait for it). */
    loaded: boolean;
    error: FetchFailure | null;
    /** The tracking numbers whose card is open. */
    open: ReadonlySet<string>;
}

export interface ShipmentList extends ListState {
    loadMore: () => void;
    toggle: (trackingNumber: string) => void;
}

const INITIAL: ListState = { rows: [], cursor: null, hasMore: false, loading: false, loaded: false, error: null, open: new Set() };

/** One page: the API's, or the sample shipments under the same filters. */
async function fetchPage(filters: ShipmentFilters, cursor: string | null): Promise<ShipmentPage | FetchFailure> {
    if (filters.isDemo) {
        const data = demoPage(filters);
        return { data, meta: { count: data.length, has_more: false, next_cursor: null } };
    }
    try {
        return await listShipments(pageQuery(filters, cursor));
    } catch (error) {
        return asFailure(error) ?? { status: 0, problem: null };
    }
}

/** The state once a page (or its refusal) arrived on top of the rows it continues. */
function arrived(state: ListState, kept: Shipment[], outcome: ShipmentPage | FetchFailure): ListState {
    if (!("data" in outcome)) return { ...state, loading: false, loaded: true, error: outcome };
    return {
        ...state, rows: kept.concat(outcome.data), cursor: outcome.meta.next_cursor,
        hasMore: Boolean(outcome.meta.has_more), loading: false, loaded: true,
    };
}

export function useShipmentList(filters: ShipmentFilters): ShipmentList {
    const [state, setState] = useState<ListState>(INITIAL);
    const generation = useRef(0);

    const load = useCallback(async (cursor: string | null, kept: Shipment[]) => {
        const id = ++generation.current;
        const reset = cursor === null;
        setState((current) => ({
            ...current, loading: true, error: null,
            ...(reset ? { rows: [], cursor: null, hasMore: false, open: new Set<string>() } : {}),
        }));
        const outcome = await fetchPage(filters, cursor);
        if (id !== generation.current) return;
        setState((current) => arrived(current, kept, outcome));
    }, [filters]);

    useEffect(() => { void load(null, []); }, [load]);

    const loadMore = () => { if (!state.loading) void load(state.cursor, state.rows); };
    const toggle = (trackingNumber: string) => setState((current) => {
        const open = new Set(current.open);
        if (open.has(trackingNumber)) open.delete(trackingNumber); else open.add(trackingNumber);
        return { ...current, open };
    });
    return { ...state, loadMore, toggle };
}
