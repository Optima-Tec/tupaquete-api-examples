// Browser-side calls — to OUR OWN Route Handlers (app/api/customers/**), never to the API:
// the signing secret lives on the server. Each call answers { status, data, problem } so a
// component can explain a refusal (409, 422, 403…) instead of just failing.

import type { ApiResult, Customer, CustomerAddress, LatLng, Problem } from "./types";

/** One page of GET /v1/customers. */
export interface CustomerPage {
    data: Customer[];
    meta: { has_more: boolean; next_cursor: string | null };
}

async function call<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
    try {
        const response = await fetch(path, init);
        const payload: unknown = await response.json().catch(() => null);
        return response.ok
            ? { status: response.status, data: payload as T, problem: null }
            : { status: response.status, data: null, problem: payload as Problem | null };
    } catch {
        return { status: 0, data: null, problem: null };
    }
}

function postJson(body: unknown): RequestInit {
    return { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

export function listCustomers(params: URLSearchParams): Promise<ApiResult<CustomerPage>> {
    return call<CustomerPage>(`/api/customers?${params.toString()}`);
}

/**
 * One record, with its switched-off addresses: they travel only when asked for, and the card — like
 * the admin's — offers "Ver N direcciones inactivas" only when there are any.
 */
export function getCustomer(id: string): Promise<ApiResult<{ data: Customer }>> {
    return call<{ data: Customer }>(`/api/customers/${encodeURIComponent(id)}?include_inactive_addresses=true`);
}

/** One change of one address — exactly one key: PATCH /v1/customers/{id}/addresses/{addressId}. */
export type AddressChange = { is_default: true } | { active: boolean };

export function updateAddress(customerId: string, addressId: string, change: AddressChange): Promise<ApiResult<{ data: CustomerAddress }>> {
    return call<{ data: CustomerAddress }>(
        `/api/customers/${encodeURIComponent(customerId)}/addresses/${encodeURIComponent(addressId)}`,
        { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(change) },
    );
}

export function createCustomer(fields: { name: string; phone: string; email?: string }): Promise<ApiResult<{ data: Customer }>> {
    return call<{ data: Customer }>("/api/customers", postJson(fields));
}

export function addAddress(
    customerId: string,
    fields: { address_text: string; address_detail?: string; location: LatLng; is_default?: boolean },
): Promise<ApiResult<{ data: CustomerAddress }>> {
    return call<{ data: CustomerAddress }>(`/api/customers/${encodeURIComponent(customerId)}/addresses`, postJson(fields));
}

/** Every live record on one phone, minus `exceptId` — GET /v1/customers?phone=… (identity is phone + name). */
export async function recordsOnPhone(phone: string, exceptId: string | null): Promise<Customer[]> {
    const result = await listCustomers(new URLSearchParams({ phone, limit: "100" }));
    return result.data ? result.data.data.filter((record) => record.id !== exceptId) : [];
}

/** Which writes this server forwards — GET /api/status. */
export async function serverDemos(): Promise<string[]> {
    const result = await call<{ demos?: string[] }>("/api/status");
    return result.data?.demos ?? [];
}
