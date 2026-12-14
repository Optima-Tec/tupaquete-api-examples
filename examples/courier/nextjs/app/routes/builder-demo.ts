// Sample stops for "ver datos de ejemplo" — what GET /v1/routes/available-stops answers, with
// fictitious people and places. Times are relative to now, so it always reads live.

import type { AvailableStop, AvailableStopAction } from "./types";

type DemoAction = Omit<AvailableStopAction, "merchant_id"> & { merchant_id?: string };

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

function stop(n: number, contact: [name: string, phone: string], address: string, point: [number, number],
    actions: DemoAction[], extra: Partial<AvailableStop> = {}): AvailableStop {
    return {
        id: `demo-stop-${n}`, address_text: address, address_detail: null, lat: point[0], lng: point[1],
        window_start: null, window_end: null, contact_name: contact[0], contact_phone: contact[1],
        customer_id: null, customer_address_id: null, merchant_id: null,
        has_pickup: actions.some((a) => a.type === "pickup"), newest_shipment_at: ago(n * 7),
        actions: actions.map((a) => ({ merchant_id: null, ...a })), withheld_deliveries: 0, ...extra,
    };
}

const PHARMACY = "demo-merchant-1";
/** Carla's order is at the pharmacy: the API lists her door only with the pharmacy in `planned`. */
const WITHHELD: Record<string, string> = { "demo-stop-5": PHARMACY };

export function demoStops(): AvailableStop[] {
    return [
        stop(1, ["Ana Rojas", "+50688881111"], "Escazú, 200 m oeste de la iglesia", [9.9187, -84.1397],
            [{ type: "dropoff", tracking_number: "TP-20260926-DEMO01" }], { address_detail: "Casa blanca, portón negro" }),
        stop(2, ["Farmacia Sol", "+50622224444"], "Sabana Norte, Torre Médica, local 3", [9.9401, -84.1003],
            [{ type: "pickup", tracking_number: "TP-20260926-DEMO02", merchant_id: PHARMACY }, { type: "pickup", tracking_number: "TP-20260926-DEMO03", merchant_id: PHARMACY }],
            { merchant_id: PHARMACY, withheld_deliveries: 1 }),
        stop(3, ["Luis Mora", "+50687776655"], "Tibás, del Colegio 100 m norte", [9.9573, -84.0822],
            [{ type: "dropoff", tracking_number: "TP-20260926-DEMO04" }]),
        stop(4, ["Panadería La Esquina", "+50689990000"], "Guadalupe, 50 m sur de la bomba", [9.9486, -84.0551],
            [{ type: "dropoff", tracking_number: "TP-20260926-DEMO05" }]),
        stop(5, ["Carla Vega", "+50684443322"], "Moravia, 100 m este del parque", [9.9612, -84.0489],
            [{ type: "dropoff", tracking_number: "TP-20260926-DEMO02", merchant_id: PHARMACY }]),
    ];
}

/** What the API would answer for `planned`: a withheld door is listed only when the stop that collects for it is planned. */
export function demoAvailable(planned: string): AvailableStop[] {
    const ids = planned ? planned.split(",") : [];
    const merchants = demoStops().filter((s) => ids.includes(s.id)).map((s) => s.merchant_id);
    return demoStops()
        .filter((s) => !WITHHELD[s.id] || merchants.includes(WITHHELD[s.id]))
        .map((s) => (ids.includes(s.id) ? { ...s, withheld_deliveries: 0 } : s));
}
