"use client";

// The open record: GET /v1/customers/{id} — the second endpoint, exercised on purpose —
// plus the other live records on its phone (?phone=), the admin's "N records on this number".

import { useCallback, useEffect, useRef, useState } from "react";
import { getCustomer, recordsOnPhone } from "./api";
import type { Customer, WriteRefusal } from "./types";

export interface CustomerRecord {
    record: Customer | null;
    sameNumber: Customer[];
    loading: boolean;
    error: WriteRefusal | null;
    /** Read it again — after a write, so the screen shows what the API now answers. */
    refresh: () => void;
}

/** What was read, and for which id: a read belongs to the record it was made for. */
interface Loaded {
    id: string | null;
    record: Customer | null;
    sameNumber: Customer[];
    error: WriteRefusal | null;
}

const NOTHING: Loaded = { id: null, record: null, sameNumber: [], error: null };

/**
 * `demo` records are shown as they are; a real id is always read from the API. A refresh of the
 * record already open keeps it on screen while the API answers — the editor stays open over it.
 */
export function useCustomerRecord(id: string | null, demo: Customer[] | null): CustomerRecord {
    const [loaded, setLoaded] = useState<Loaded>(NOTHING);
    const [loading, setLoading] = useState(false);
    const [refreshes, setRefreshes] = useState(0);
    const generation = useRef(0);
    const shownId = useRef<string | null>(null);

    useEffect(() => {
        const mine = ++generation.current;
        if (!id || demo) {
            const found = id ? demo?.find((r) => r.id === id) ?? null : null;
            const others = found?.phone ? (demo ?? []).filter((r) => r.phone === found.phone && r.id !== id) : [];
            setLoaded({ id, record: found, sameNumber: others, error: null });
            setLoading(false);
            return;
        }
        if (shownId.current !== id) setLoading(true);
        void (async () => {
            const result = await getCustomer(id);
            if (mine !== generation.current) return;
            if (!result.data) {
                setLoaded({ id, record: null, sameNumber: [], error: { status: result.status, problem: result.problem } });
                setLoading(false);
                return;
            }
            const found = result.data.data;
            const others = found.phone ? await recordsOnPhone(found.phone, found.id) : [];
            if (mine !== generation.current) return;
            shownId.current = id;
            setLoaded({ id, record: found, sameNumber: others, error: null });
            setLoading(false);
        })();
    }, [id, demo, refreshes]);

    const refresh = useCallback(() => setRefreshes((n) => n + 1), []);
    // Until the effect has run for a new id, what is in state is the previous record's:
    // show it as loading, never as the record just picked.
    const current = loaded.id === id;
    return {
        record: current ? loaded.record : null,
        sameNumber: current ? loaded.sameNumber : [],
        loading: loading || !current,
        error: current ? loaded.error : null,
        refresh,
    };
}
