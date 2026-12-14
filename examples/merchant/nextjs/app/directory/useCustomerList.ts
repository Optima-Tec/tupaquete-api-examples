"use client";

// The directory list: one page of GET /v1/customers at a time, by name (the admin panel's
// catalogue order), the next page asked with the cursor the previous one answered.

import { useCallback, useEffect, useRef, useState } from "react";
import { listCustomers } from "./api";
import type { SearchFilters } from "./phone";
import type { Customer, WriteRefusal } from "./types";

const PAGE_SIZE = 25;

export interface CustomerList {
    rows: Customer[];
    hasMore: boolean;
    loading: boolean;
    error: WriteRefusal | null;
    loadMore: () => void;
    reload: () => void;
}

/**
 * `filters` null keeps what is on screen (the typed text is still too short); `{}` is the
 * whole catalogue. An answer that arrives after the filters changed is dropped.
 */
export function useCustomerList(filters: SearchFilters | null, enabled: boolean): CustomerList {
    const [rows, setRows] = useState<Customer[]>([]);
    const [cursor, setCursor] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<WriteRefusal | null>(null);
    const [reloads, setReloads] = useState(0);
    const generation = useRef(0);
    const key = filters === null ? null : JSON.stringify(filters);

    const fetchPage = useCallback(async (from: string | null, reset: boolean) => {
        if (key === null) return;
        const mine = ++generation.current;
        const params = new URLSearchParams({ limit: String(PAGE_SIZE), sort: "name" });
        const parsed = JSON.parse(key) as SearchFilters;
        if (parsed.q) params.set("q", parsed.q);
        if (parsed.phone) params.set("phone", parsed.phone);
        if (from) params.set("cursor", from);
        setLoading(true);
        setError(null);
        const result = await listCustomers(params);
        if (mine !== generation.current) return;
        setLoading(false);
        if (!result.data) {
            setError({ status: result.status, problem: result.problem });
            return;
        }
        const page = result.data;
        setRows((current) => (reset ? page.data : current.concat(page.data)));
        setCursor(page.meta.next_cursor);
        setHasMore(page.meta.has_more);
    }, [key]);

    useEffect(() => {
        if (!enabled || key === null) return;
        setRows([]);
        setCursor(null);
        setHasMore(false);
        void fetchPage(null, true);
    }, [enabled, key, reloads, fetchPage]);

    const loadMore = useCallback(() => {
        if (hasMore && !loading && cursor) void fetchPage(cursor, false);
    }, [hasMore, loading, cursor, fetchPage]);

    const reload = useCallback(() => setReloads((n) => n + 1), []);

    return { rows, hasMore, loading, error, loadMore, reload };
}
