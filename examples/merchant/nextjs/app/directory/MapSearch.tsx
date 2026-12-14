"use client";

// The search box above a map that takes a point: "Buscar" (or Enter) asks OpenStreetMap, the map
// moves there and the pin is proposed — the person adjusts it. See geocode.ts for the rules.

import { useState } from "react";
import { findPlace } from "./geocode";
import type { MapSearchStrings } from "./map-search-strings";
import type { LatLng } from "./types";

interface MapSearchProps {
    t: MapSearchStrings;
    /** The area on screen, to prefer what is there; null before the map has drawn. */
    viewbox: () => string | null;
    onFound: (point: LatLng) => void;
}

export function MapSearch({ t, viewbox, onFound }: MapSearchProps) {
    const [query, setQuery] = useState("");
    const [note, setNote] = useState<string | null>(null);

    async function run() {
        const text = query.trim();
        if (!text) return;
        setNote(t.searching);
        try {
            const place = await findPlace(text, viewbox(), t.lang);
            if (!place) {
                setNote(t.none);
                return;
            }
            onFound({ lat: place.lat, lng: place.lng });
            setNote(t.found(place.label));
        } catch {
            setNote(t.failed);
        }
    }

    return (
        <>
            <div className="map-search">
                <input type="search" autoComplete="off" placeholder={t.placeholder} aria-label={t.placeholder} value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    // Inside the address form, Enter would submit it.
                    onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void run(); } }} />
                <button type="button" className="btn-sm" onClick={() => void run()}>{t.go}</button>
            </div>
            <p className="map-search-note">{note ?? t.note}</p>
        </>
    );
}
