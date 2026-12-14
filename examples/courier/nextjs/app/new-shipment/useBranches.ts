"use client";

// GET /v1/branches, asked when the wizard opens (and again when the sample data is left).
// With the sample data on screen nothing is fetched — nor with a courier key, which files
// under its own branch and has no list to load.

import { useEffect, useState } from "react";
import type { WriteRefusal } from "../directory/types";
import { listBranches } from "./api";
import { DEMO_BRANCHES } from "./demo";
import type { Branch } from "./types";

export interface Branches {
    list: Branch[];
    loading: boolean;
    error: WriteRefusal | null;
}

export function useBranches(demo: boolean, enabled: boolean): Branches {
    const [list, setList] = useState<Branch[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<WriteRefusal | null>(null);

    useEffect(() => {
        if (demo || !enabled) return;
        let cancelled = false;
        setLoading(true);
        setError(null);
        void listBranches().then((result) => {
            if (cancelled) return;
            setLoading(false);
            if (!result.data) {
                setError({ status: result.status, problem: result.problem });
                return;
            }
            setList(result.data.data);
        });
        return () => { cancelled = true; };
    }, [demo, enabled]);

    if (demo) return { list: DEMO_BRANCHES, loading: false, error: null };
    return enabled ? { list, loading, error } : { list: [], loading: false, error: null };
}
