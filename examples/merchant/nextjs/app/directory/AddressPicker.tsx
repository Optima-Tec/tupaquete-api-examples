"use client";

// The record's ACTIVE addresses as ONE dropdown, the admin panel's card control: closed it shows
// the default (or asks to pick one), open it lists the others — picking one makes it the
// default (PATCH { is_default: true }) — and "+ Add address" last. Switching one off lives in
// "Editar", as in the admin. Below it, the fold of switched-off addresses, each with "Switch on" —
// only when the record has any, like the admin's.

import { useState } from "react";
import type { AddressChange } from "./api";
import { ChevronIcon, EyeIcon, PinIcon } from "./icons";
import type { DirectoryStrings } from "./strings";
import type { CustomerAddress, WriteRefusal } from "./types";

/** Whether a write is live, and why not when it is not. */
export interface AddAddressState {
    live: boolean;
    why: string;
}

interface AddressPickerProps {
    t: DirectoryStrings;
    addresses: CustomerAddress[];
    add: AddAddressState;
    change: AddAddressState;
    /** The address being changed right now, if any — its buttons wait. */
    changing: string | null;
    /** The API's refusal of the last change, shown under the picker until the next one. */
    changeError: WriteRefusal | null;
    errorText: (refusal: WriteRefusal) => string;
    onAdd: () => void;
    onChange: (address: CustomerAddress, change: AddressChange) => void;
    onPreview: (address: CustomerAddress) => void;
}

/** One address as the admin lists it everywhere: pin, text, and the pills with the directions. */
export function AddressOption({ address, t }: { address: CustomerAddress; t: DirectoryStrings }) {
    return (
        <>
            <PinIcon />
            <span className="txt">
                <span className="line1">{address.address_text}</span>
                <span className="line2">
                    {address.is_default && <span className="pill">{t.defaultPill}</span>}
                    {address.active === false && <span className="pill off">{t.inactivePill}</span>}
                    <span>{address.address_detail ?? ""}</span>
                </span>
            </span>
        </>
    );
}

export function Eye({ address, t, onPreview }: { address: CustomerAddress; t: DirectoryStrings; onPreview: (a: CustomerAddress) => void }) {
    return (
        <button type="button" className="eye" title={t.preview} aria-label={t.preview} onClick={() => onPreview(address)}>
            <EyeIcon />
        </button>
    );
}

export function AddressPicker({
    t, addresses, add, change, changing, changeError, errorText, onAdd, onChange, onPreview,
}: AddressPickerProps) {
    const [open, setOpen] = useState(false);
    const [showInactive, setShowInactive] = useState(false);
    const active = addresses.filter((a) => a.active !== false);
    const inactive = addresses.filter((a) => a.active === false);
    const selected = active.find((a) => a.is_default) ?? null;
    const others = active.filter((a) => a !== selected);
    const busy = (address: CustomerAddress) => !change.live || changing === address.id;

    return (
        <>
            <div className={`picker${open ? " open" : ""}`}>
                <div className="picker-row">
                    <button type="button" className="picker-opt" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
                        {selected ? <AddressOption address={selected} t={t} /> : <span className="txt soft">{t.noDefault}</span>}
                        <ChevronIcon />
                    </button>
                    {selected && <Eye address={selected} t={t} onPreview={onPreview} />}
                </div>
                {open && (
                    <ul className="picker-list" role="listbox">
                        {others.map((address) => (
                            <li key={address.id} className="picker-row" role="option" aria-selected="false">
                                <button type="button" className="picker-opt" disabled={busy(address)} title={change.live ? t.makeDefault : change.why}
                                    aria-label={t.makeDefault} onClick={() => { setOpen(false); onChange(address, { is_default: true }); }}>
                                    <AddressOption address={address} t={t} />
                                </button>
                                <Eye address={address} t={t} onPreview={onPreview} />
                            </li>
                        ))}
                        <li className="picker-row">
                            <button type="button" className="picker-opt picker-add" disabled={!add.live} title={add.why} onClick={onAdd}>
                                + {t.addAddress}
                            </button>
                        </li>
                    </ul>
                )}
            </div>
            {changeError && <p className="muted-note change-error" role="alert">{errorText(changeError)}</p>}
            {inactive.length > 0 && (
            <div className="inactive-fold">
                <button type="button" className="fold-link" onClick={() => setShowInactive(!showInactive)}>
                    {showInactive ? t.hideInactive : t.showInactive(inactive.length)}
                </button>
                {showInactive && (
                    <ul className="inactive-list">
                        {inactive.map((address) => (
                            <li key={address.id} className="picker-row">
                                <span className="picker-opt"><AddressOption address={address} t={t} /></span>
                                <Eye address={address} t={t} onPreview={onPreview} />
                                <button type="button" className="btn-sm row-act" disabled={busy(address)} title={change.live ? "" : change.why}
                                    onClick={() => onChange(address, { active: true })}>
                                    {t.reactivate}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            )}
        </>
    );
}
