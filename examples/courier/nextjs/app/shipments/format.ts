// Small pure helpers of the «Envíos» screen: dates, the shipment's person, the package line
// and the words for a refusal.

import type { ShipmentsStrings } from "./strings";
import type { FetchFailure, Shipment, ShipmentPerson } from "./types";

const NOBODY: Partial<ShipmentPerson> = {};

/** A date as the admin shows it: 28 sep., 10:03. */
export function formatDate(t: ShipmentsStrings, iso: string | null): string | null {
    if (!iso) return null;
    return new Date(iso).toLocaleString(t.locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** The shipment's person: the recipient of a delivery, the sender of a pickup. */
export function personOf(shipment: Shipment): Partial<ShipmentPerson> {
    return shipment.recipient ?? shipment.sender ?? NOBODY;
}

/** Weight · measures · declared value, the ones the shipment has. */
export function packageLine(t: ShipmentsStrings, shipment: Shipment): string {
    const pkg = shipment.package ?? { weight_g: null, length_cm: null, width_cm: null, height_cm: null, declared_value_cents: null };
    return [
        pkg.weight_g ? `${pkg.weight_g} g` : null,
        pkg.length_cm ? `${pkg.length_cm}×${pkg.width_cm}×${pkg.height_cm} cm` : null,
        pkg.declared_value_cents ? `₡${(pkg.declared_value_cents / 100).toLocaleString(t.locale)}` : null,
    ].filter(Boolean).join(" · ");
}

/** What a refused list call means, in words. */
export function problemText(t: ShipmentsStrings, failure: FetchFailure): string {
    if (failure.status === 0) return t.shOffline;
    if (failure.status === 503 && failure.problem?.code === "not_configured") return t.shSetup;
    if (failure.status === 404) return t.shNotFound;
    return failure.problem?.detail || t.shRequestFailed;
}

/** The QR's SVG as an image source: base64 of its UTF-8 bytes. */
export function svgDataUri(svg: string): string {
    let binary = "";
    for (const byte of new TextEncoder().encode(svg)) binary += String.fromCharCode(byte);
    return `data:image/svg+xml;base64,${btoa(binary)}`;
}
