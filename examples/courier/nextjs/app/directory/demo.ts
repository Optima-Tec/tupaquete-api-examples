// Sample records for "view sample data": what GET /v1/customers answers, so the directory
// can be explored before the server has credentials. Nothing is ever written to them.

import type { Customer } from "./types";

export const DEMO_CUSTOMERS: Customer[] = [
    {
        id: "f1815383-798d-4a8f-9c74-6b11c4a710c2",
        name: "Ana Rojas",
        phone: "+50688881234",
        email: "ana.rojas@example.com",
        merchant: { id: "5e0c1a2b-3d4e-4f60-8a7b-9c0d1e2f3a4b", name: "Zapatos Mora" },
        created_at: "2026-09-15T16:02:11.482913+00:00",
        updated_at: "2026-09-15T16:02:11.482913+00:00",
        shipments: { received: 3, sent: 0 },
        addresses: [
            {
                id: "fb920e0a-b5b1-4e04-a24f-a5a4453e8e90", address_text: "Casa, Escazú", address_detail: "Portón negro",
                is_default: true, active: true, place_id: null, location: { lat: 9.918, lng: -84.135 },
                district: { id: 121, name: "Escazu", canton: "Escazu", province: "San Jose" },
            },
            {
                id: "6f15f38c-8d39-4d2e-a1e2-6d77972898fc", address_text: "Oficina, Sabana Norte", address_detail: null,
                is_default: false, active: true, place_id: null, location: { lat: 9.9392, lng: -84.1006 },
                district: { id: 108, name: "Mata Redonda", canton: "San Jose", province: "San Jose" },
            },
            {
                id: "3c9e1f2a-7b8d-4e5f-9a0b-1c2d3e4f5a6b", address_text: "Zapote, casa anterior", address_detail: "Se mudó en agosto",
                is_default: false, active: false, place_id: null, location: { lat: 9.921, lng: -84.056 },
                district: { id: 105, name: "Zapote", canton: "San Jose", province: "San Jose" },
            },
        ],
    },
    {
        id: "0c9e6f3a-3b0e-4a3c-9c55-2b8f1d7e4a11",
        name: "Luis Mora",
        phone: "+50670001122",
        email: null,
        merchant: null,
        created_at: "2026-09-16T09:12:40.000000+00:00",
        updated_at: "2026-09-16T09:12:40.000000+00:00",
        shipments: { received: 1, sent: 1 },
        addresses: [
            {
                id: "a1b2c3d4-0000-4000-8000-000000000001", address_text: "Desamparados, 300 m este del cementerio",
                address_detail: "Entregar en caja", is_default: true, active: true, place_id: null, location: null, district: null,
            },
        ],
    },
];
