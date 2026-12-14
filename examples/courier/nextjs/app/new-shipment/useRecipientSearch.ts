"use client";

// The directory search the admin's wizard uses: a phone goes as ?phone=, anything else as
// ?q=, from three characters, 350 ms after the last key. "Ver catálogo" lists everyone by
// name. With the sample data on screen, the directory's sample records are searched instead.
// A courier's own shipment (no merchant) files its people among the direct recipients, so a
// courier key keeps only those.

import { useCallback, useEffect, useRef, useState } from "react";
import { listCustomers } from "../directory/api";
import { DEMO_CUSTOMERS } from "../directory/demo";
import type { Actor, Customer, WriteRefusal } from "../directory/types";
import { shipmentPhone } from "./body";

const DEBOUNCE_MS = 350;

export interface RecipientSearch {
    q: string;
    results: Customer[];
    searched: boolean;
    searching: boolean;
    error: WriteRefusal | null;
    type: (text: string) => void;
    catalog: () => void;
    reset: () => void;
}

function demoMatches(raw: string, catalog: boolean): Customer[] {
    const needle = raw.toLowerCase();
    return DEMO_CUSTOMERS.filter((c) => catalog || c.name.toLowerCase().includes(needle) || (c.phone ?? "").includes(needle.replace(/\s/g, "")));
}

export function useRecipientSearch(demo: boolean, actor: Actor): RecipientSearch {
    const [q, setQ] = useState("");
    const [results, setResults] = useState<Customer[]>([]);
    const [searched, setSearched] = useState(false);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState<WriteRefusal | null>(null);
    const generation = useRef(0);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const run = useCallback(async (text: string, catalog: boolean) => {
        const raw = text.trim();
        const mine = ++generation.current;
        if (!catalog && raw.length < 3 && !/^\+?\d{8,}$/.test(raw.replace(/\s/g, ""))) {
            setResults([]); setSearched(false); setSearching(false); return;
        }
        if (demo) { setResults(demoMatches(raw, catalog)); setSearched(true); return; }
        const params = new URLSearchParams({ limit: "20", sort: "name" });
        const phone = shipmentPhone(raw);
        if (!catalog) params.set(phone ? "phone" : "q", phone ?? raw);
        setSearching(true);
        setError(null);
        const result = await listCustomers(params);
        if (mine !== generation.current) return;
        setSearching(false);
        setSearched(true);
        const found = result.data?.data ?? [];
        setResults(actor === "courier" ? found.filter((c) => !c.merchant) : found);
        if (!result.data) setError({ status: result.status, problem: result.problem });
    }, [demo, actor]);

    const type = useCallback((text: string) => {
        setQ(text);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void run(text, false), DEBOUNCE_MS);
    }, [run]);
    const catalog = useCallback(() => {
        setQ("");
        clearTimeout(timer.current);
        void run("", true);
    }, [run]);
    const reset = useCallback(() => {
        clearTimeout(timer.current);
        generation.current++;
        setQ(""); setResults([]); setSearched(false); setSearching(false); setError(null);
    }, []);

    return { q, results, searched, searching, error, type, catalog, reset };
}
