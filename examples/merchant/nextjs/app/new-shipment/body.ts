// Pure helpers of the wizard — no hooks, no side effects: the phone as the API wants it,
// which step comes when, whether a step is complete, and the body POST /v1/shipments takes.

import type { Actor } from "../directory/types";
import type { ShipmentDetails, StepKind, WizardState } from "./types";

/** 8 local digits become +506…; an international number passes as typed without spaces. */
export function shipmentPhone(raw: string): string | null {
    const compact = raw.replace(/[\s-]/g, "");
    if (/^\d{8}$/.test(compact)) return `+506${compact}`;
    if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact;
    return null;
}

/** A delivery starts at the branch; a pickup starts at the person and ends at the branch. */
export function stepKinds(w: WizardState): StepKind[] {
    return w.type === "delivery" ? ["branch", "person", "details"] : ["person", "branch", "details"];
}

export function currentStep(w: WizardState): StepKind {
    return stepKinds(w)[w.step - 1];
}

function personReady(w: WizardState): boolean {
    if (w.mode === "existing") return Boolean(w.customer && w.addressId);
    const base = w.inline.name.trim() !== "" && shipmentPhone(w.inline.phone) !== null;
    if (w.mode === "request") return base;
    return base && w.inline.address_text.trim() !== "" && w.inline.location !== null;
}

/** A courier key files under its own branch: its branch step is always complete. */
export function stepReady(w: WizardState, kind: StepKind, actor: Actor): boolean {
    if (kind === "branch") return actor === "courier" || Boolean(w.branch);
    if (kind === "person") return personReady(w);
    return w.details.order_ref.trim() !== "";
}

/** The recipient (or the sender, for a pickup): a directory record, or a person typed in. */
function person(w: WizardState): Record<string, unknown> {
    if (w.mode === "existing") return w.customer ? { customer_id: w.customer.id, address_id: w.addressId || undefined } : {};
    const typed = { name: w.inline.name.trim(), phone: shipmentPhone(w.inline.phone) ?? w.inline.phone };
    if (w.mode === "request") return { ...typed, request_location: true };
    const detail = w.inline.address_detail.trim();
    return {
        ...typed,
        address_text: w.inline.address_text.trim(),
        ...(detail ? { address_detail: detail } : {}),
        ...(w.inline.location ? { location: w.inline.location } : {}),
    };
}

/** The package the API accepts — only the fields typed in. */
function packageOf(d: ShipmentDetails): Record<string, number> {
    const pkg: Record<string, number> = {};
    for (const key of ["weight_g", "length_cm", "width_cm", "height_cm"] as const) {
        if (d[key] !== "") pkg[key] = Number(d[key]);
    }
    if (d.declared !== "") pkg.declared_value_cents = Math.round(Number(d.declared) * 100);
    return pkg;
}

/**
 * The body POST /v1/shipments takes — built from the wizard, never from the key (the merchant
 * comes from the credential). A courier key names no branch: it always creates in its own.
 */
export function shipmentBody(w: WizardState, actor: Actor): Record<string, unknown> {
    const d = w.details;
    const pkg = packageOf(d);
    return {
        type: w.type,
        ...(w.type === "delivery" ? { origin: w.origin, recipient: person(w) } : { sender: person(w) }),
        order_ref: d.order_ref.trim(),
        ...(d.external_ref.trim() ? { external_ref: d.external_ref.trim() } : {}),
        ...(actor === "merchant" ? { branch: w.branch } : {}),
        ...(d.notes.trim() ? { notes: d.notes.trim() } : {}),
        priority: d.priority,
        pod_required: d.pod,
        ...(w.type === "delivery" ? { pin_required: d.pin } : {}),
        ...(Object.keys(pkg).length ? { package: pkg } : {}),
    };
}

/** "Ana Rojas · Casa, Escazú" — the person as the summary of the last step shows it. */
export function personSummary(w: WizardState, viaWhatsapp: string): string {
    if (w.mode === "existing") {
        if (!w.customer) return "—";
        const address = w.customer.addresses.find((a) => a.id === w.addressId);
        return `${w.customer.name}${address ? ` · ${address.address_text}` : ""}`;
    }
    if (w.mode === "request") return `${w.inline.name} · ${viaWhatsapp}`;
    return `${w.inline.name} · ${w.inline.address_text}`;
}

/** The person's name as the wizard holds it: a record's identity is phone + name, so it is the filed record's too. */
export function personName(w: WizardState): string {
    if (w.mode === "existing") return w.customer ? w.customer.name : "";
    return w.inline.name;
}

/** Why a call failed, in words: the network, the missing credentials, or the API's own detail. */
export function problemText(
    t: { nwOffline: string; nwSetup: string; nwGeneric: string },
    error: { status: number; problem: { code?: string; detail?: string } | null },
): string {
    if (error.status === 0) return t.nwOffline;
    if (error.status === 503 && error.problem?.code === "not_configured") return t.nwSetup;
    return error.problem?.detail || t.nwGeneric;
}
