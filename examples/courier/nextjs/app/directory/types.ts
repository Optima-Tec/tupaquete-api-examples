// The public contract of the customers endpoints, as the browser sees it through our own
// Route Handlers. Mirrors the live API reference (/v1/docs): copy these into your project.

export type Lang = "es" | "en" | "pt";

/** Which copy of the examples this is: the courier's own systems, or one merchant's. */
export type Actor = "courier" | "merchant";

export interface LatLng {
    lat: number;
    lng: number;
}

export interface District {
    id: number;
    name: string;
    canton: string;
    province: string;
}

export interface CustomerAddress {
    id: string;
    address_text: string;
    address_detail: string | null;
    is_default: boolean;
    /** False when the address was switched off: it travels only when asked for. */
    active: boolean;
    place_id: string | null;
    location: LatLng | null;
    district: District | null;
}

export interface Customer {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    /** The merchant whose directory the record belongs to — null for a walk-in. */
    merchant: { id: string; name: string } | null;
    created_at: string;
    updated_at: string;
    /** Active addresses, default first — plus the switched-off ones, after them, when asked for. */
    addresses: CustomerAddress[];
    shipments: { received: number; sent: number };
}

/** RFC 9457 problem, plus the fields some endpoints add. */
export interface Problem {
    status?: number;
    title?: string;
    detail?: string;
    request_id?: string;
    /** Set by our own Route Handlers when the server has no credentials yet. */
    code?: string;
    /** The live record a 409 of POST /v1/customers names. */
    existing_id?: string;
    errors?: { field: string; message: string }[];
}

/** One call to our own Route Handlers: `status` 0 means the network itself failed. */
export interface ApiResult<T> {
    status: number;
    data: T | null;
    problem: Problem | null;
}

/** What a write form keeps of a refusal, to explain it. */
export interface WriteRefusal {
    status: number;
    problem: Problem | null;
}
