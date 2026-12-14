"use client";

// "Editar": the record's editor — the holder's data, read only, and its addresses, where one is
// switched off (the default cannot be: the API answers 409, so its button says why).
// Address changes are saved at once.

import { AddressOption, Eye, type AddAddressState } from "./AddressPicker";
import type { AddressChange } from "./api";
import type { DirectoryStrings } from "./strings";
import type { Customer, CustomerAddress, WriteRefusal } from "./types";

interface EditRecordDialogProps {
    t: DirectoryStrings;
    record: Customer;
    change: AddAddressState;
    changing: string | null;
    changeError: WriteRefusal | null;
    errorText: (refusal: WriteRefusal) => string;
    onChange: (address: CustomerAddress, change: AddressChange) => void;
    onPreview: (address: CustomerAddress) => void;
    onClose: () => void;
}

/** A holder field: shown, never editable. */
function ReadonlyField({ label, value }: { label: string; value: string | null }) {
    return (
        <div className="edit-field">
            <span className="edit-label">{label}</span>
            <div className="edit-readonly">{value || "—"}</div>
        </div>
    );
}

export function EditRecordDialog({ t, record, change, changing, changeError, errorText, onChange, onPreview, onClose }: EditRecordDialogProps) {
    const active = record.addresses.filter((a) => a.active !== false);
    const busy = (address: CustomerAddress) => !change.live || changing === address.id;
    return (
        <div className="dir-overlay" role="dialog" aria-modal="true" aria-label={t.editTitle}
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
            <div className="dir-modal edit">
                <header>
                    <div style={{ minWidth: 0 }}><h4>{t.editTitle}</h4><p>{record.name}</p></div>
                    <button type="button" className="btn-sm" aria-label={t.close} onClick={onClose}>✕</button>
                </header>
                <div className="body">
                    <section className="block">
                        <p className="block-title">{t.holder}</p>
                        <ReadonlyField label={t.nameLabel} value={record.name} />
                        <ReadonlyField label={t.phoneLabel} value={record.phone} />
                        <ReadonlyField label={t.emailLabel} value={record.email} />
                    </section>
                    <section>
                        <p className="block-title">{t.addressesTitle(active.length)}</p>
                        <p className="muted-note" style={{ margin: "0 0 .5rem" }}>{t.editInstant}</p>
                        {active.length > 0 ? (
                            <ul className="edit-list">
                                {active.map((address) => (
                                    <li key={address.id} className="picker-row">
                                        <span className="picker-opt"><AddressOption address={address} t={t} /></span>
                                        <Eye address={address} t={t} onPreview={onPreview} />
                                        <button type="button" className="btn-sm row-act" disabled={address.is_default || busy(address)}
                                            title={address.is_default ? t.defaultLocked : change.live ? "" : change.why}
                                            onClick={() => onChange(address, { active: false })}>
                                            {t.deactivate}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : <p className="muted-note">{t.addressesEmpty}</p>}
                        {changeError && <p className="muted-note change-error" role="alert">{errorText(changeError)}</p>}
                    </section>
                </div>
            </div>
        </div>
    );
}
