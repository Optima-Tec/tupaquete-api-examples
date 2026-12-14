// Sample shipments for «ver datos de ejemplo» — fictitious people and places, filtered here the
// way the API would (status, and the exact tracking number or order_ref).

import type { ShipmentFilters } from "./query";
import type { Shipment, ShipmentPerson } from "./types";

const HOUR_MS = 3_600_000;

function ago(hours: number): string {
    return new Date(Date.now() - hours * HOUR_MS).toISOString();
}

function person(name: string, phone: string, address: string, detail: string | null): ShipmentPerson {
    return { name, phone, address_text: address, address_detail: detail, location: null, customer_id: null, address_id: null };
}

function shipment(n: number, status: string, type: Shipment["type"], who: ShipmentPerson, extra: Partial<Shipment> = {}): Shipment {
    return {
        tracking_number: `TP-20260928-DEMO0${n}`, order_ref: `PEDIDO-10${n}`, external_ref: null, type, origin: type === "delivery" ? "merchant" : null,
        service_type: "door_to_door", status, priority: "medium", ...(type === "delivery" ? { recipient: who } : { sender: who }),
        window_start: null, window_end: null, notes: null, pod_required: true, pin_required: false,
        package: { weight_g: null, length_cm: null, width_cm: null, height_cm: null, declared_value_cents: null },
        category: null, sla_due_at: null, sla_breached_at: null, branch_id: null, merchant_id: null,
        created_at: ago(n * 5), updated_at: ago(n * 2), ...extra,
    };
}

export function demoShipments(): Shipment[] {
    return [
        shipment(1, "in_transit", "delivery", person("Ana Rojas", "+50688881111", "Escazú, 200 m oeste de la iglesia", "Casa blanca, portón negro"), { priority: "high", notes: "Llamar antes de llegar", pin_required: true }),
        shipment(2, "assigned", "pickup", person("Farmacia Sol", "+50622224444", "Sabana Norte, Torre Médica, local 3", null)),
        shipment(3, "delivered", "delivery", person("Luis Mora", "+50687776655", "Tibás, del Colegio 100 m norte", null), { package: { weight_g: 1200, length_cm: 30, width_cm: 20, height_cm: 10, declared_value_cents: 2_500_000 } }),
        shipment(4, "failed", "delivery", person("Panadería La Esquina", "+50689990000", "Guadalupe, 50 m sur de la bomba", null)),
    ];
}

/** The sample shipments under the screen's filters (the date segment does not apply to them). */
export function demoPage(filters: ShipmentFilters): Shipment[] {
    const q = filters.q.toUpperCase();
    return demoShipments().filter((row) => (!filters.statuses.size || (filters.statuses as ReadonlySet<string>).has(row.status))
        && (!q || row.tracking_number === q || row.order_ref === filters.q));
}
