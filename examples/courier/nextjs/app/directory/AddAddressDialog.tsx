"use client";

// "New address": POST /v1/customers/{id}/addresses, in the admin panel's popup — the point
// on the map, the text, the directions, and whether it becomes the default. The API does
// not geocode, so the pin is not optional: an integrator's own form captures it; here a
// tap on an OpenStreetMap map. One address per point: a pin the record already has answers
// 200 with the stored address instead of a new one.

import { type FormEvent, useEffect, useRef, useState } from "react";
import { addAddress } from "./api";
import { LeafletMap } from "./LeafletMap";
import { MapSearch } from "./MapSearch";
import type { DirectoryStrings } from "./strings";
import type { Customer, LatLng, WriteRefusal } from "./types";
import { WriteProblem } from "./WriteProblem";

const COUNTRY_VIEW = { center: { lat: 9.9333, lng: -84.0833 }, zoom: 12 };

interface AddAddressDialogProps {
    t: DirectoryStrings;
    record: Customer;
    onClose: () => void;
    /** The API's answer: 201 (a new address) or 200 (the record already had that point). */
    onSaved: (status: 201 | 200) => void;
}

/** Where the map opens: the record's default point, any point it has, or the whole country. */
function startView(record: Customer): { center: LatLng; zoom: number } {
    const located = record.addresses.filter((a) => a.location);
    const anchor = located.find((a) => a.is_default) ?? located[0];
    return anchor?.location ? { center: anchor.location, zoom: 15 } : COUNTRY_VIEW;
}

export function AddAddressDialog({ t, record, onClose, onSaved }: AddAddressDialogProps) {
    const first = record.addresses.length === 0;
    const [text, setText] = useState("");
    // The map search: where to fly, and the area on screen it prefers.
    const [focus, setFocus] = useState<LatLng | null>(null);
    const view = useRef<string | null>(null);
    const [detail, setDetail] = useState("");
    const [pin, setPin] = useState<LatLng | null>(null);
    const [makeDefault, setMakeDefault] = useState(first);
    const [saving, setSaving] = useState(false);
    const [refusal, setRefusal] = useState<WriteRefusal | null>(null);
    const [start] = useState(() => startView(record));

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !saving) onClose(); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose, saving]);

    function pick(point: LatLng) {
        // Six decimals are ~10 cm: plenty, and the API compares points to five.
        setPin({ lat: Number(point.lat.toFixed(6)), lng: Number(point.lng.toFixed(6)) });
        setRefusal(null);
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (saving || text.trim() === "" || !pin) return;
        setSaving(true);
        setRefusal(null);
        const result = await addAddress(record.id, {
            address_text: text.trim(),
            location: pin,
            ...(detail.trim() ? { address_detail: detail.trim() } : {}),
            // The first address of a record is its default anyway: the flag goes only when it asks for something.
            ...(makeDefault && !first ? { is_default: true } : {}),
        });
        setSaving(false);
        if ((result.status === 201 || result.status === 200) && result.data) {
            onSaved(result.status);
            return;
        }
        setRefusal({ status: result.status, problem: result.problem });
    }

    return (
        <div className="dir-overlay" role="dialog" aria-modal="true" aria-label={t.addrTitle}
            onClick={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
            <form className="dir-modal addr" noValidate onSubmit={submit}>
                <header>
                    <div style={{ minWidth: 0 }}>
                        <h4>{t.addrTitle}</h4>
                        <p>{record.name}</p>
                    </div>
                    <button type="button" className="btn-sm" aria-label={t.close} onClick={onClose} disabled={saving}>✕</button>
                </header>
                <div className="body addr-form">
                    <div>
                        <MapSearch t={t.mapSearch} viewbox={() => view.current} onFound={(point) => { setFocus(point); pick(point); }} />
                        <LeafletMap className="addr-map" center={start.center} zoom={start.zoom} pin={pin} onPick={pick}
                            focus={focus} onView={(viewbox) => { view.current = viewbox; }} />
                        <p className={`addr-readout${!pin && text.trim() !== "" ? " warn" : ""}`}>
                            {pin
                                ? <>{t.addrPoint} <code>{`{ "lat": ${pin.lat}, "lng": ${pin.lng} }`}</code></>
                                : text.trim() ? t.addrNoPoint : t.addrMapHint}
                        </p>
                    </div>
                    <div className="field">
                        <label htmlFor="addr-text">{t.addrTextLabel} *</label>
                        <input id="addr-text" type="text" autoComplete="off" maxLength={500} placeholder={t.addrTextPh} autoFocus
                            value={text} onChange={(event) => { setText(event.target.value); setRefusal(null); }} />
                    </div>
                    <div className="field">
                        <label htmlFor="addr-detail">{t.addrDetailLabel}</label>
                        <input id="addr-detail" type="text" autoComplete="off" maxLength={255} placeholder={t.addrDetailPh}
                            value={detail} onChange={(event) => { setDetail(event.target.value); setRefusal(null); }} />
                    </div>
                    <label className="addr-check">
                        <input type="checkbox" checked={makeDefault} disabled={first} onChange={(event) => setMakeDefault(event.target.checked)} />
                        <span>{first ? t.addrFirstDefault : t.addrMakeDefault}</span>
                    </label>
                    <WriteProblem refusal={refusal} t={t} failed={t.addrFailed}
                        specific={(status) => (status === 404 ? <p>{t.addrNotFound}</p> : null)} />
                </div>
                <footer>
                    <button type="button" className="btn-sm" onClick={onClose} disabled={saving}>{t.cancel}</button>
                    <button type="submit" className="btn-primary" disabled={saving || text.trim() === "" || !pin}>
                        {saving ? t.addrSaving : t.addrSave}
                    </button>
                </footer>
            </form>
        </div>
    );
}
