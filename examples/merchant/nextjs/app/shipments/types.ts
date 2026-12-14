// The public contract of GET /v1/shipments and GET /v1/shipments/{tracking_number}/label, as
// the browser sees it through our own Route Handlers. Mirrors the live API reference
// (/v1/docs): copy these into your project.

import type { Problem } from "../directory/types";

export type ShipmentStatus =
    | "assigned" | "in_transit" | "at_branch" | "delivered" | "failed" | "return_pending" | "returned" | "cancelled";

/** The date segment above the list: the admin's quick ranges, or none. */
export type DateRange = "today" | "yesterday" | "week" | "month" | "all";

/** The person of a shipment — the recipient of a delivery, the sender of a pickup. */
export interface ShipmentPerson {
    name: string | null;
    phone: string | null;
    address_text: string | null;
    address_detail: string | null;
    location: { lat: number; lng: number } | null;
    customer_id: string | null;
    address_id: string | null;
}

export interface ShipmentPackage {
    weight_g: number | null;
    length_cm: number | null;
    width_cm: number | null;
    height_cm: number | null;
    declared_value_cents: number | null;
}

export interface Shipment {
    tracking_number: string;
    order_ref: string | null;
    external_ref: string | null;
    type: "delivery" | "pickup";
    origin: string | null;
    service_type: string;
    status: string;
    priority: string;
    recipient?: ShipmentPerson;
    sender?: ShipmentPerson;
    window_start: string | null;
    window_end: string | null;
    notes: string | null;
    pod_required: boolean;
    pin_required: boolean;
    package: ShipmentPackage | null;
    category: string | null;
    sla_due_at: string | null;
    sla_breached_at: string | null;
    branch_id: string | null;
    merchant_id: string | null;
    created_at: string;
    updated_at: string;
}

export interface ShipmentPage {
    data: Shipment[];
    meta: { request_id?: string; count: number; has_more: boolean; next_cursor: string | null };
}

/** The JSON label: everything to lay out your own. */
export interface ShipmentLabel {
    shipment: Shipment;
    qr: { content: string; svg: string };
    courier_name: string;
    support_phone: string | null;
}

/** A call that did not answer 2xx: its status (0 when the network itself failed) and its problem. */
export interface FetchFailure {
    status: number;
    problem: Problem | null;
}
