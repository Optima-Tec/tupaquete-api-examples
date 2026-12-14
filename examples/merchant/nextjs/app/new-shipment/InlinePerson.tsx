"use client";

// "Crear nueva" and "Solicitar ubicación": the person typed in. A new one needs the point on
// the map — the API does not geocode — plus the address text; a location request only needs
// the name and the phone, and the API asks for the point by WhatsApp.

import { useRef, useState } from "react";
import { LeafletMap } from "../directory/LeafletMap";
import { MapSearch } from "../directory/MapSearch";
import type { LatLng } from "../directory/types";
import { shipmentPhone } from "./body";
import type { NewShipmentStrings } from "./strings";
import type { InlinePerson as Person, PersonMode } from "./types";

const SAN_JOSE: LatLng = { lat: 9.9333, lng: -84.0833 };

interface InlinePersonProps {
    t: NewShipmentStrings;
    mode: Exclude<PersonMode, "existing">;
    person: Person;
    onChange: <K extends keyof Person>(field: K, value: Person[K]) => void;
}

function Contact({ t, person, onChange }: Omit<InlinePersonProps, "mode">) {
    const phoneBad = person.phone.trim() !== "" && !shipmentPhone(person.phone);
    return (
        <div className="nw-grid2">
            <div className="nw-field">
                <label htmlFor="nw-name">{t.nwContactName}</label>
                <input id="nw-name" maxLength={120} placeholder={t.nwContactNamePh} value={person.name} onChange={(event) => onChange("name", event.target.value)} />
            </div>
            <div className="nw-field">
                <label htmlFor="nw-phone">{t.nwContactPhone}</label>
                <input id="nw-phone" type="tel" placeholder="8888 8888" value={person.phone} onChange={(event) => onChange("phone", event.target.value)} />
                <span className="sub" style={{ color: "var(--rt-red)" }}>{phoneBad ? t.nwPhoneBad : ""}</span>
            </div>
        </div>
    );
}

export function InlinePerson({ t, mode, person, onChange }: InlinePersonProps) {
    const [focus, setFocus] = useState<LatLng | null>(null);
    const view = useRef<string | null>(null);
    if (mode === "request") {
        return <><Contact t={t} person={person} onChange={onChange} /><p className="notice" style={{ margin: 0 }}>{t.nwRequestNote}</p></>;
    }
    const at = person.location;
    // Six decimals are ~10 cm: plenty, and the API compares points to five.
    const pick = (point: LatLng) => onChange("location", { lat: Number(point.lat.toFixed(6)), lng: Number(point.lng.toFixed(6)) });
    return (
        <>
            <MapSearch t={t.mapSearch} viewbox={() => view.current} onFound={(point) => { setFocus(point); pick(point); }} />
            <LeafletMap className="nw-map" center={at ?? SAN_JOSE} zoom={at ? 16 : 12} pin={at} onPick={pick}
                focus={focus} onView={(viewbox) => { view.current = viewbox; }} />
            <span className="sub" style={{ fontSize: ".72rem", color: "var(--text-soft)" }}>{at ? t.nwPinSet(at.lat, at.lng) : t.nwMapHint}</span>
            <div className="nw-field">
                <label htmlFor="nw-addr">{t.nwAddrText}</label>
                <input id="nw-addr" maxLength={500} placeholder={t.nwAddrTextPh} value={person.address_text} onChange={(event) => onChange("address_text", event.target.value)} />
            </div>
            <div className="nw-field">
                <label htmlFor="nw-detail">{t.nwAddrDetail}</label>
                <input id="nw-detail" maxLength={255} placeholder={t.nwAddrDetailPh} value={person.address_detail} onChange={(event) => onChange("address_detail", event.target.value)} />
            </div>
            <Contact t={t} person={person} onChange={onChange} />
        </>
    );
}
