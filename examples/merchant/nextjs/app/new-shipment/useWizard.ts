"use client";

// The wizard's state: the shipment type, the step, the branch, the person and the details.
// One object, changed through small setters, so every step reads the same picture.

import { useCallback, useState } from "react";
import type { InlinePerson, ShipmentDetails, WizardState } from "./types";

/** order_ref starts as a UUID: the API requires one, and a retry with it never duplicates. */
function freshDetails(): ShipmentDetails {
    return {
        order_ref: crypto.randomUUID ? crypto.randomUUID() : `order-${Date.now()}`, external_ref: "", priority: "medium", notes: "",
        pod: true, pin: false, weight_g: "", length_cm: "", width_cm: "", height_cm: "", declared: "",
    };
}

function freshWizard(branch = ""): WizardState {
    return {
        type: "delivery", origin: "merchant", step: 1, branch, mode: "existing", customer: null, addressId: "",
        inline: { name: "", phone: "", address_text: "", address_detail: "", location: null },
        details: freshDetails(),
    };
}

export interface Wizard {
    w: WizardState;
    patch: (changes: Partial<WizardState>) => void;
    setInline: <K extends keyof InlinePerson>(field: K, value: InlinePerson[K]) => void;
    setDetail: <K extends keyof ShipmentDetails>(field: K, value: ShipmentDetails[K]) => void;
    /** Start over — a new order_ref; the branch is kept only when asked. */
    reset: (keepBranch?: boolean) => void;
}

export function useWizard(): Wizard {
    const [w, setW] = useState<WizardState>(() => freshWizard());
    const patch = useCallback((changes: Partial<WizardState>) => setW((current) => ({ ...current, ...changes })), []);
    const setInline = useCallback(<K extends keyof InlinePerson>(field: K, value: InlinePerson[K]) => {
        setW((current) => ({ ...current, inline: { ...current.inline, [field]: value } }));
    }, []);
    const setDetail = useCallback(<K extends keyof ShipmentDetails>(field: K, value: ShipmentDetails[K]) => {
        setW((current) => ({ ...current, details: { ...current.details, [field]: value } }));
    }, []);
    const reset = useCallback((keepBranch = false) => setW((current) => freshWizard(keepBranch ? current.branch : "")), []);
    return { w, patch, setInline, setDetail, reset };
}
