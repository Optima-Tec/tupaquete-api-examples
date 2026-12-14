// Finding a place on the map: OpenStreetMap's Nominatim.
//
// The API does not geocode: this search belongs to the example, not to tupaquete.net, and runs in
// the browser — no key is involved. Nominatim's public service allows one search a second and no
// search-as-you-type, so it runs on "Buscar" or Enter only. It finds neighbourhoods and landmarks
// (most Costa Rican addresses have no house number), so it moves the map and proposes the pin;
// the person adjusts it. Usage policy: https://operations.osmfoundation.org/policies/nominatim/

const GEO_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
const GEO_MIN_GAP_MS = 1100;
let lastSearch = 0;

export interface Place {
    lat: number;
    lng: number;
    label: string;
}

interface NominatimResult {
    lat: string;
    lon: string;
    display_name: string;
    category: string;
}

/**
 * The place Nominatim finds for the text, biased to `viewbox` (the area on screen) when given;
 * null when none. An area (a neighbourhood, a district, a town) wins over a single point that
 * shares its name — a bus stop called "Barrio Escalante" must not beat the neighbourhood.
 */
export async function findPlace(query: string, viewbox: string | null, language: string): Promise<Place | null> {
    const wait = lastSearch + GEO_MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastSearch = Date.now();
    const params = new URLSearchParams({ q: query, format: "jsonv2", limit: "5", "accept-language": language });
    if (viewbox) params.set("viewbox", viewbox);
    const response = await fetch(`${GEO_SEARCH_URL}?${params.toString()}`);
    if (!response.ok) throw new Error(`nominatim ${response.status}`);
    const places = (await response.json()) as NominatimResult[];
    const place = places.find((p) => p.category === "place" || p.category === "boundary") ?? places[0];
    return place ? { lat: Number(place.lat), lng: Number(place.lon), label: place.display_name } : null;
}
