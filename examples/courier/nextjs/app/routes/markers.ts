// The map's markers as Leaflet divIcons: a divIcon takes an HTML string, so the few glyphs a
// marker carries live here as markup (the rest of the screen draws them as React, icons.tsx).

import type { DivIcon } from "leaflet";
import { driverColor, pinClass, stopKind } from "./format";
import type { RouteDetail, RouteStop } from "./types";

type LeafletModule = typeof import("leaflet");

const svg = (body: string, width = 2) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const GLYPH = {
    home: svg('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', 2.5),
    mapPin: svg('<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>'),
    car: svg('<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>'),
    motorbike: svg('<circle cx="5" cy="17" r="3"/><circle cx="19" cy="17" r="3"/><path d="M8 17h5l3-6h-4l-2-3H7M16 11l3 6M12 5h3l1 3"/>'),
    bike: svg('<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>'),
    footprints: svg('<path d="M4 16v-2.4C4 11.5 3 10.5 3 8c0-2.7 1.5-6 4.5-6C9.4 2 10 3.8 10 5.5c0 3.1-2 5.7-2 8.7V16a2 2 0 1 1-4 0M20 20v-2.4c0-2.1 1-3.1 1-5.6 0-2.7-1.5-6-4.5-6C14.6 6 14 7.8 14 9.5c0 3.1 2 5.7 2 8.7V20a2 2 0 1 0 4 0M16 17h4M4 13h4"/>'),
};

/** The vehicle glyph per travel mode, as GET /v1/drivers names it. */
export const VEHICLE_GLYPH: Record<string, string> = {
    DRIVE: GLYPH.car, TWO_WHEELER: GLYPH.motorbike, BICYCLE: GLYPH.bike, WALK: GLYPH.footprints,
};

/** A numbered stop pin, coloured like the timeline's badge; the return to the branch is a house. */
export function stopPinIcon(L: LeafletModule, stop: RouteStop): DivIcon {
    const label = stopKind(stop) === "return" ? GLYPH.home : String(stop.sequence);
    return L.divIcon({
        className: "", iconSize: [24, 24], iconAnchor: [12, 12],
        html: `<div class="rt-pin ${pinClass(stop)}">${label}</div>`,
    });
}

/** The driver's teardrop: their stable colour, the vehicle glyph, a halo while live. */
export function driverIcon(L: LeafletModule, route: RouteDetail, vehicle: string | null): DivIcon {
    const color = driverColor(route.driver?.id);
    const freshness = route.position?.freshness ?? "offline";
    const glyph = (vehicle && VEHICLE_GLYPH[vehicle]) ?? GLYPH.mapPin;
    return L.divIcon({
        className: "", iconSize: [36, 36], iconAnchor: [18, 36],
        html: `<div class="rt-driver ${freshness}"><span class="halo" style="background:${color}40"></span><span class="drop" style="background:${color}"></span><span class="glyph">${glyph}</span></div>`,
    });
}
