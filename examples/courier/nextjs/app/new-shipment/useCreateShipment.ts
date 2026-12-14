"use client";

// "Crear Envío": POST /v1/shipments through this server, and what it answered — kept on
// screen until the next attempt or "Crear otro envío".

import { useCallback, useState } from "react";
import { createShipment } from "./api";
import type { CreateResult } from "./types";

export interface ShipmentCreation {
    submitting: boolean;
    result: CreateResult | null;
    submit: (body: Record<string, unknown>) => void;
    reset: () => void;
}

export function useCreateShipment(): ShipmentCreation {
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<CreateResult | null>(null);
    const submit = useCallback((body: Record<string, unknown>) => {
        setSubmitting(true);
        setResult(null);
        void createShipment(body).then((answer) => {
            setResult(answer);
            setSubmitting(false);
        });
    }, []);
    const reset = useCallback(() => { setResult(null); setSubmitting(false); }, []);
    return { submitting, result, submit, reset };
}
