"use client";

// An OpenStreetMap map through Leaflet — no API key, no account. Leaflet touches `window`,
// so the library is imported inside an effect: it only ever loads in the browser.
//
// The API does not geocode: the point of an address comes from YOUR side. `onPick` turns
// the map into that input — a tap drops the pin, and the pin can be dragged.

import { useEffect, useRef } from "react";
import type { Map as LeafletMapInstance, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "./types";

/** Leaflet's marker images, served from the same release the stylesheet comes from. */
const MARKER_IMAGES = "https://unpkg.com/leaflet@1.9.4/dist/images/";

interface LeafletMapProps {
    center: LatLng;
    zoom: number;
    pin: LatLng | null;
    /** When set, a tap drops (or moves) the pin, and the pin can be dragged. */
    onPick?: (point: LatLng) => void;
    /** A point to show up close — what the map search found. The view moves there. */
    focus?: LatLng | null;
    /** The area on screen after every move, as Nominatim's viewbox — the map search prefers it. */
    onView?: (viewbox: string) => void;
    className?: string;
}

export function LeafletMap({ center, zoom, pin, onPick, focus = null, onView, className = "dir-map" }: LeafletMapProps) {
    const element = useRef<HTMLDivElement>(null);
    const map = useRef<LeafletMapInstance | null>(null);
    const marker = useRef<Marker | null>(null);
    const leaflet = useRef<typeof import("leaflet") | null>(null);
    // The latest props, read by Leaflet's handlers without re-creating the map.
    const latest = useRef({ pin, onPick, onView });
    latest.current = { pin, onPick, onView };

    /** Put the marker where `latest.current.pin` says — or take it away. */
    function syncMarker() {
        const L = leaflet.current;
        const instance = map.current;
        if (!L || !instance) return;
        const point = latest.current.pin;
        if (!point) {
            marker.current?.remove();
            marker.current = null;
            return;
        }
        if (marker.current) {
            marker.current.setLatLng([point.lat, point.lng]);
            return;
        }
        const draggable = Boolean(latest.current.onPick);
        const created = L.marker([point.lat, point.lng], { draggable }).addTo(instance);
        if (draggable) {
            created.on("dragend", () => {
                const { lat, lng } = created.getLatLng();
                latest.current.onPick?.({ lat, lng });
            });
        }
        marker.current = created;
    }

    // Create the map once; the view is the operator's from then on.
    useEffect(() => {
        let cancelled = false;
        void import("leaflet").then((L) => {
            if (cancelled || !element.current) return;
            leaflet.current = L;
            L.Icon.Default.imagePath = MARKER_IMAGES;
            const instance = L.map(element.current, { scrollWheelZoom: false }).setView([center.lat, center.lng], zoom);
            L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
                maxZoom: 19,
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
            }).addTo(instance);
            instance.on("click", (event) => latest.current.onPick?.({ lat: event.latlng.lat, lng: event.latlng.lng }));
            const reportView = () => latest.current.onView?.(instance.getBounds().toBBoxString());
            instance.on("moveend", reportView);
            reportView();
            map.current = instance;
            syncMarker();
            // The map mounts inside a dialog that is still sizing itself.
            setTimeout(() => instance.invalidateSize(), 60);
        });
        return () => {
            cancelled = true;
            map.current?.remove();
            map.current = null;
            marker.current = null;
        };
        // Mounted once on purpose: `center` and `zoom` are the starting view, not a binding.
    }, []);

    useEffect(syncMarker, [pin]);
    useEffect(() => {
        if (focus && map.current) map.current.setView([focus.lat, focus.lng], 17);
    }, [focus]);

    return <div ref={element} className={className} />;
}
