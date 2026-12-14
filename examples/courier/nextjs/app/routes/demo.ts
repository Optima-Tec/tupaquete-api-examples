// Sample data for "ver datos de ejemplo": what GET /v1/routes, GET /v1/routes/{id} and
// GET /v1/drivers answer. Times are relative to now, so it always reads live.

import type { Driver, RouteDetail, RouteStop, RouteSummary, StopAction } from "./types";

export interface RoutesDemo {
    drivers: Driver[];
    live: RouteSummary[];
    history: RouteSummary[];
    details: Record<string, RouteDetail>;
}

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

function inHours(hours: number): string {
    const date = new Date();
    date.setMinutes(0, 0, 0);
    date.setHours(date.getHours() + hours);
    return date.toISOString();
}

function action(type: StopAction["type"], tracking: string, status: string, completedAgo?: number | null, failure?: string): StopAction {
    return {
        type, tracking_number: tracking, merchant_id: null, status,
        completed_at: completedAgo == null ? null : ago(completedAgo), failure_reason: failure ?? null,
    };
}

function stop(sequence: number, status: string, address: string, point: [number, number], actions: StopAction[], extra: Partial<RouteStop> = {}): RouteStop {
    return {
        id: "", sequence, status, is_current: false, return_to_base: false, address_text: address, address_detail: null,
        lat: point[0], lng: point[1], window_start: null, window_end: null, pod_required: true, pin_required: false,
        customer_id: null, customer_address_id: null, actions, ...extra,
    };
}

/** The row GET /v1/routes answers for one route: the return to the branch is not a served stop. */
function summary(route: RouteDetail): RouteSummary {
    const served = route.stops.filter((s) => !s.return_to_base);
    return {
        id: route.id, status: route.status, driver: route.driver,
        stops_done: served.filter((s) => s.status === "completed" || s.status === "failed").length, stops_total: served.length,
        created_at: route.created_at, started_at: route.started_at, completed_at: route.completed_at,
    };
}

const uno = { id: "demo-driver-1", name: "Andrea Solís" };
const dos = { id: "demo-driver-2", name: "Marco Rojas" };

function activeRoute(): Omit<RouteDetail, "version" | "end"> {
    return {
        id: "demo-route-1", status: "active", driver: uno, created_at: ago(180), started_at: ago(120), completed_at: null,
        paused_at: null, pause_reason: null,
        position: { lat: 9.9219, lng: -84.0489, heading: 135, speed_mps: 6.2, accuracy_m: 8, recorded_at: ago(0.7), freshness: "live" },
        stops: [
            stop(1, "completed", "Barrio Escalante, avenida 7, calle 33", [9.9354, -84.0712], [action("dropoff", "TP-20260925-A1B2C3", "completed", 95)], { address_detail: "Casa esquinera portón negro" }),
            stop(2, "completed", "Los Yoses, 200 m sur de la rotonda", [9.9321, -84.0614], [action("dropoff", "TP-20260925-D4E5F6", "completed", 70), action("pickup", "TP-20260925-G7H8J9", "completed", 68)], { pin_required: true }),
            stop(3, "failed", "San Pedro, frente al parque central", [9.9276, -84.0518], [action("dropoff", "TP-20260925-K1L2M3", "failed", null, "recipient_absent")], { address_detail: "Local 4" }),
            stop(4, "pending", "Curridabat, Condominio Las Palmas", [9.9198, -84.0462], [action("dropoff", "TP-20260925-N4P5Q6", "pending"), action("dropoff", "TP-20260925-R7S8T9", "pending")], { is_current: true, address_detail: "Casa 12", window_start: inHours(2), window_end: inHours(4) }),
            stop(5, "pending", "Zapote, 100 m este de la iglesia", [9.9114, -84.0589], [action("dropoff", "TP-20260925-U1V2W3", "pending")], { pod_required: false }),
            stop(6, "pending", "Sucursal Central", [9.9333, -84.0833], [action("return", "TP-20260925-K1L2M3", "pending")], { return_to_base: true, pod_required: false }),
        ],
    };
}

function assignedRoute(): Omit<RouteDetail, "version" | "end"> {
    return {
        id: "demo-route-2", status: "assigned", driver: dos, created_at: ago(60), started_at: null, completed_at: null,
        paused_at: null, pause_reason: null, position: null,
        stops: [
            stop(1, "pending", "Barreal de Heredia, bodega 3", [9.9902, -84.1302], [action("pickup", "TP-20260925-X4Y5Z6", "pending")]),
            stop(2, "pending", "Belén, Ciudad Cariari", [9.9841, -84.1462], [action("dropoff", "TP-20260925-B7C8D9", "pending")], { address_detail: "Oficina 210", pod_required: false }),
        ],
    };
}

function completedRoute(): Omit<RouteDetail, "version" | "end"> {
    return {
        id: "demo-route-3", status: "completed", driver: uno, created_at: ago(1800), started_at: ago(1740), completed_at: ago(1560),
        paused_at: null, pause_reason: null, position: null,
        stops: [
            stop(1, "completed", "Barrio Amón, calle 7", [9.9448, -84.0938], [action("dropoff", "TP-20260924-F1G2H3", "completed", 1640)]),
            stop(2, "completed", "Guadalupe, 50 m oeste del templo", [9.9539, -84.0821], [action("dropoff", "TP-20260924-J4K5L6", "completed", 1600)]),
            stop(3, "failed", "Moravia, Residencial Los Colegios", [9.9462, -84.0684], [action("dropoff", "TP-20260924-M7N8P9", "failed", null, "wrong_address")], { address_detail: "Casa 31" }),
        ],
    };
}

/** What GET /v1/routes/{id} adds for editing: each stop's id, the version and the end. */
function editable(route: Omit<RouteDetail, "version" | "end">): RouteDetail {
    return {
        ...route, version: 1, end: { mode: "round_trip", final_stop_id: null },
        stops: route.stops.map((s) => ({ ...s, id: `${route.id}-stop-${s.sequence}` })),
    };
}

export function demoRoutes(): RoutesDemo {
    const active = editable(activeRoute());
    const assigned = editable(assignedRoute());
    const completed = editable(completedRoute());
    return {
        drivers: [
            { id: uno.id, name: uno.name, branch_id: null, vehicle_type: "TWO_WHEELER", active: true },
            { id: dos.id, name: dos.name, branch_id: null, vehicle_type: "DRIVE", active: true },
        ],
        live: [assigned, active].map(summary), history: [completed].map(summary),
        details: Object.fromEntries([active, assigned, completed].map((route) => [route.id, route])),
    };
}
