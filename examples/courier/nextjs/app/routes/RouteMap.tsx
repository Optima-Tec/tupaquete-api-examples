"use client";

// The open route on an OpenStreetMap map through Leaflet — no key, no account: the numbered
// stops, the dashed line between them, and the driver's last point. The stops keep their own
// copy of the address and point (where the driver goes), so the map needs nothing else.
//
// Leaflet touches `window`, so it is imported inside an effect. The map is built once per
// route; a refresh only moves the driver's marker, so the viewer's zoom is kept.

import { useEffect, useRef } from "react";
import type { Map as LeafletMapInstance, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { driverIcon, stopPinIcon } from "./markers";
import type { RouteDetail } from "./types";

type LeafletModule = typeof import("leaflet");

const SAN_JOSE: [number, number] = [9.9333, -84.0833];

/** Leaflet renders a tooltip string as HTML: the address is the operator's text, so escape it. */
function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function drawRoute(L: LeafletModule, map: LeafletMapInstance, route: RouteDetail): void {
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
    const points = route.stops.map((stop): [number, number] => [stop.lat, stop.lng]);
    if (points.length > 1) L.polyline(points, { color: "#64748b", weight: 3, opacity: 0.5, dashArray: "6 6" }).addTo(map);
    for (const stop of route.stops) {
        L.marker([stop.lat, stop.lng], { icon: stopPinIcon(L, stop), zIndexOffset: stop.is_current ? 500 : 0 })
            .bindTooltip(`${stop.return_to_base ? "" : `#${stop.sequence} · `}${escapeHtml(stop.address_text)}`)
            .addTo(map);
    }
    const bounds = points.concat(route.position ? [[route.position.lat, route.position.lng]] : []);
    if (bounds.length) map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    else map.setView(SAN_JOSE, 12);
}

export function RouteMap({ route, vehicle }: { route: RouteDetail; vehicle: string | null }) {
    const element = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMapInstance | null>(null);
    const leaflet = useRef<LeafletModule | null>(null);
    const driver = useRef<Marker | null>(null);
    // The latest route, read when the library arrives after a refresh already came in.
    const latest = useRef({ route, vehicle });
    latest.current = { route, vehicle };

    /** Put the driver's marker where the latest answer says — or take it away. */
    function placeDriver() {
        const L = leaflet.current;
        const instance = map.current;
        if (!L || !instance) return;
        const { route: current, vehicle: mode } = latest.current;
        if (!current.position) {
            driver.current?.remove();
            driver.current = null;
            return;
        }
        const at: [number, number] = [current.position.lat, current.position.lng];
        const icon = driverIcon(L, current, mode);
        if (driver.current) driver.current.setLatLng(at).setIcon(icon);
        else driver.current = L.marker(at, { icon, zIndexOffset: 1000 }).addTo(instance);
    }

    // Built once: the parent gives each route its own map (key = route id).
    useEffect(() => {
        let cancelled = false;
        void import("leaflet").then((L) => {
            if (cancelled || !element.current) return;
            leaflet.current = L;
            const instance = L.map(element.current, { scrollWheelZoom: false, attributionControl: true, zoomControl: false });
            map.current = instance;
            drawRoute(L, instance, latest.current.route);
            placeDriver();
        });
        return () => {
            cancelled = true;
            map.current?.remove();
            map.current = null;
            driver.current = null;
        };
        // Mounted once on purpose: later answers only move the driver (the effect below).
    }, []);

    const position = route.position;
    useEffect(placeDriver, [position?.lat, position?.lng, position?.freshness, vehicle]);

    return <div ref={element} className="rt-map" />;
}
