"use client";

// The right column: one record as GET /v1/customers/{id} answers it — the holder, the
// active addresses, the shipment counts and the other records on the same phone (the raw
// JSON is in the screen's "Respuesta del API" popup). "Editar" opens the admin's editor with
// what the API can do; merging is an admin-panel action today and shows, disabled.

import { useState } from "react";
import { AddressPicker, type AddAddressState } from "./AddressPicker";
import { EditRecordDialog } from "./EditRecordDialog";
import type { AddressChange } from "./api";
import { MailIcon, PhoneIcon } from "./icons";
import type { DirectoryStrings } from "./strings";
import type { Actor, Customer, CustomerAddress, WriteRefusal } from "./types";

interface CustomerDetailProps {
    t: DirectoryStrings;
    actor: Actor;
    record: Customer;
    sameNumber: Customer[];
    add: AddAddressState;
    change: AddAddressState;
    changing: string | null;
    changeError: WriteRefusal | null;
    errorText: (refusal: WriteRefusal) => string;
    onClose: () => void;
    onAddAddress: () => void;
    onChange: (address: CustomerAddress, change: AddressChange) => void;
    onPreview: (address: CustomerAddress) => void;
}

export function CustomerDetail({
    t, actor, record, sameNumber, add, change, changing, changeError, errorText,
    onClose, onAddAddress, onChange, onPreview,
}: CustomerDetailProps) {
    const [editing, setEditing] = useState(false);
    const activeCount = record.addresses.filter((a) => a.active !== false).length;
    const others = sameNumber.length;
    return (
        <div className="dir-detail">
            <div className="dir-head">
                <div>
                    <h3 title={record.name}>{record.name}</h3>
                    <div className="dir-badges">
                        <span className="dir-counts" title={t.countsTitle}>{t.counts(record.shipments.received, record.shipments.sent)}</span>
                        {actor === "courier" && <span className="badge merchant">{record.merchant ? record.merchant.name : t.walkIn}</span>}
                    </div>
                </div>
                <div className="dir-actions">
                    <button type="button" className="btn-sm" onClick={() => setEditing(true)}>{t.edit}</button>
                    <button type="button" className="btn-sm" aria-label={t.close} onClick={onClose}>✕</button>
                </div>
            </div>

            <section className="block">
                <p className="block-title">{t.holder}</p>
                <div className="holder">
                    <div title={t.phoneLabel}>
                        <PhoneIcon />
                        {record.phone ? <span className="mono">{record.phone}</span> : <span className="soft">{t.noPhone}</span>}
                    </div>
                    <div title={t.emailLabel}>
                        <MailIcon />
                        {record.email ? <span className="ellipsis">{record.email}</span> : <span className="soft">{t.noEmail}</span>}
                    </div>
                </div>
            </section>

            <section>
                <div className="sec-head">
                    <p className="block-title" style={{ margin: 0 }}>{t.addressesTitle(activeCount)}</p>
                    {record.addresses.length > 0 && (
                        <button type="button" className="add-link" disabled={!add.live} title={add.why} onClick={onAddAddress}>
                            + {t.addShort}
                        </button>
                    )}
                </div>
                {record.addresses.length > 0 ? (
                    <AddressPicker t={t} addresses={record.addresses} add={add} change={change} changing={changing}
                        changeError={changeError} errorText={errorText}
                        onAdd={onAddAddress} onChange={onChange} onPreview={onPreview} />
                ) : (
                    <>
                        <p className="muted-note" style={{ margin: "0 0 .5rem" }}>{t.addressesEmpty}</p>
                        <button type="button" className="add-dashed" disabled={!add.live} title={add.why} onClick={onAddAddress}>
                            + {t.addAddress}
                        </button>
                    </>
                )}
            </section>

            {others > 0 && (
                <div className="merge-bar">
                    <strong>{t.duplicateBadge(others + 1)}</strong>
                    <span>{t.mergeHint}</span>
                </div>
            )}
            {editing && (
                <EditRecordDialog t={t} record={record} change={change} changing={changing} changeError={changeError}
                    errorText={errorText} onChange={onChange} onPreview={onPreview} onClose={() => setEditing(false)} />
            )}
        </div>
    );
}
