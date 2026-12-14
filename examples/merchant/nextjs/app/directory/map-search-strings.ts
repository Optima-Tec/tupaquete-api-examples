// The map search's words, shared by the two maps that take a point: "Nueva dirección" in the
// directory and "Crear nueva" in the new-shipment wizard.

import type { Lang } from "./types";

export interface MapSearchStrings {
    /** Sent to Nominatim as accept-language, so the place comes back named in the screen's language. */
    lang: Lang;
    placeholder: string;
    go: string;
    searching: string;
    note: string;
    found: (label: string) => string;
    none: string;
    failed: string;
}

export const MAP_SEARCH: Record<Lang, MapSearchStrings> = {
    es: {
        lang: "es",
        placeholder: "Buscar un barrio o un lugar conocido",
        go: "Buscar",
        searching: "Buscando en OpenStreetMap…",
        note: "La búsqueda es de este ejemplo, con OpenStreetMap: el API de tupaquete.net no geocodifica.",
        found: (label) => `Encontrado: ${label}. Ajusta el punto si hace falta.`,
        none: "No encontramos ese lugar. Prueba con el barrio o un punto conocido.",
        failed: "La búsqueda de OpenStreetMap no respondió. Marca el punto en el mapa.",
    },
    pt: {
        lang: "pt",
        placeholder: "Buscar um bairro ou um lugar conhecido",
        go: "Buscar",
        searching: "Buscando no OpenStreetMap…",
        note: "A busca é deste exemplo, com OpenStreetMap: a API da tupaquete.net não geocodifica.",
        found: (label) => `Encontrado: ${label}. Ajuste o ponto se precisar.`,
        none: "Não encontramos esse lugar. Tente com o bairro ou um ponto conhecido.",
        failed: "A busca do OpenStreetMap não respondeu. Marque o ponto no mapa.",
    },
    en: {
        lang: "en",
        placeholder: "Search a neighbourhood or a landmark",
        go: "Search",
        searching: "Searching OpenStreetMap…",
        note: "The search belongs to this example, with OpenStreetMap: the tupaquete.net API does not geocode.",
        found: (label) => `Found: ${label}. Adjust the point if needed.`,
        none: "No place found. Try the neighbourhood or a landmark.",
        failed: "The OpenStreetMap search did not answer. Drop the point on the map.",
    },
};
