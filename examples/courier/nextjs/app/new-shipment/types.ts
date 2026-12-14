// The "Nuevo envío" wizard's own shapes: the courier's branches (GET /v1/branches) and what
// the operator fills in. The recipient comes from the directory's contract (../directory/types).

import type { Customer, LatLng } from "../directory/types";

/** One row of GET /v1/branches. */
export interface Branch {
    id: string;
    slug: string;
    name: string;
    timezone: string;
    active: boolean;
}

/** A delivery leaves a branch (or the store) for the recipient; a pickup brings a package to a branch. */
export type ShipmentType = "delivery" | "pickup";
/** Where a delivery starts: the package is at the branch already, or it is collected at the store. */
export type Origin = "branch" | "merchant";
/** The person step: a directory record, one typed in with a map pin, or a WhatsApp location request. */
export type PersonMode = "existing" | "new" | "request";
export type StepKind = "branch" | "person" | "details";

export interface InlinePerson {
    name: string;
    phone: string;
    address_text: string;
    address_detail: string;
    location: LatLng | null;
}

/** The details step, as typed: the numbers stay text until the body is built. */
export interface ShipmentDetails {
    order_ref: string;
    external_ref: string;
    priority: string;
    notes: string;
    pod: boolean;
    pin: boolean;
    weight_g: string;
    length_cm: string;
    width_cm: string;
    height_cm: string;
    declared: string;
}

export interface WizardState {
    type: ShipmentType;
    origin: Origin;
    step: number;
    branch: string;
    mode: PersonMode;
    customer: Customer | null;
    addressId: string;
    inline: InlinePerson;
    details: ShipmentDetails;
}

/** What POST /v1/shipments answered: the status (0 = the local server was not reached) and the JSON. */
export interface CreateResult {
    status: number;
    payload: unknown;
}

/** The part of a 201 the success card shows. */
export interface CreatedShipment {
    tracking_number: string;
    recipient?: { customer_id?: string | null } | null;
    sender?: { customer_id?: string | null } | null;
    warnings?: { reason: string; detail?: string }[];
}

/** A refusal of POST /v1/shipments: RFC 9457, plus the fields and the shipment a 409 names. */
export interface CreateProblem {
    type?: string;
    detail?: string;
    request_id?: string;
    tracking_number?: string;
    errors?: { field?: string; message: string }[];
}
