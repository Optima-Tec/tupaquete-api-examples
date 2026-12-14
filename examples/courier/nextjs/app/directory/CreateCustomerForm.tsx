"use client";

// "New customer": POST /v1/customers. The admin panel's create form — name, phone, email.
// The API asks for the phone: without one a record is never
// deduplicated, so a retried request would create it twice. The directory is NOT a field:
// it comes from the key.

import { type FormEvent, useEffect, useState } from "react";
import { createCustomer, recordsOnPhone } from "./api";
import { toE164 } from "./phone";
import type { DirectoryStrings } from "./strings";
import type { Actor, Customer, WriteRefusal } from "./types";
import { WriteProblem } from "./WriteProblem";

interface CreateCustomerFormProps {
    t: DirectoryStrings;
    actor: Actor;
    onCancel: () => void;
    /** The record the API created (201). */
    onCreated: (record: Customer) => void;
    /** A record already on this number, opened instead of creating another. */
    onOpenExisting: (id: string, phone: string | null) => void;
}

export function CreateCustomerForm({ t, actor, onCancel, onCreated, onOpenExisting }: CreateCustomerFormProps) {
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [saving, setSaving] = useState(false);
    const [hits, setHits] = useState<Customer[]>([]);
    const [refusal, setRefusal] = useState<WriteRefusal | null>(null);
    const e164 = toE164(phone);

    // GET /v1/customers?phone=… once the number is whole — the check the API leaves to the integrator.
    useEffect(() => {
        setHits([]);
        if (!e164) return;
        let current = true;
        const timer = setTimeout(() => {
            void recordsOnPhone(e164, null).then((found) => { if (current) setHits(found); });
        }, 400);
        return () => { current = false; clearTimeout(timer); };
    }, [e164]);

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (saving || name.trim() === "" || !e164) return;
        setSaving(true);
        setRefusal(null);
        const result = await createCustomer({ name: name.trim(), phone: e164, ...(email.trim() ? { email: email.trim() } : {}) });
        setSaving(false);
        if (result.status === 201 && result.data) {
            onCreated(result.data.data);
            return;
        }
        setRefusal({ status: result.status, problem: result.problem });
    }

    const phoneSub = e164
        ? <>{t.phoneSendsAs} <code>{e164}</code></>
        : phone.trim() ? t.phoneIncomplete : t.phoneRequired;
    const listed = hits.slice(0, 3);

    return (
        <form className="dir-create" noValidate onSubmit={submit}>
            <h3>{t.newTitle}</h3>
            <div className="field">
                <label htmlFor="dc-name">{t.nameLabel} *</label>
                <input id="dc-name" type="text" autoComplete="off" maxLength={120} placeholder={t.namePh} autoFocus
                    value={name} onChange={(event) => { setName(event.target.value); setRefusal(null); }} />
            </div>
            <div className="field">
                <label htmlFor="dc-phone">{t.phoneLabel} *</label>
                <input id="dc-phone" type="tel" autoComplete="off" placeholder="8888 8888"
                    value={phone} onChange={(event) => { setPhone(event.target.value); setRefusal(null); }} />
                <p className={`sub${phone.trim() !== "" && !e164 ? " warn" : ""}`}>{phoneSub}</p>
                {hits.length > 0 && (
                    <div className="phone-known" role="status">
                        <strong>{hits.length === 1 ? t.phoneKnownOne(hits[0].name, hits[0].shipments.received) : t.phoneKnownMany(hits.length)}</strong>
                        <ul>
                            {listed.map((record) => (
                                <li key={record.id}>
                                    <span>{record.name}{actor === "courier" ? ` · ${record.merchant ? record.merchant.name : t.walkIn}` : ""}</span>
                                    <button type="button" className="link-btn" onClick={() => onOpenExisting(record.id, e164)}>{t.open}</button>
                                </li>
                            ))}
                        </ul>
                        <p className="foot">{t.phoneKnownHint(hits.length)}</p>
                    </div>
                )}
            </div>
            <div className="field">
                <label htmlFor="dc-email">{t.emailLabel}</label>
                <input id="dc-email" type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            {actor === "courier" && (
                <p className="sub">{t.directoryNote}</p>
            )}
            <WriteProblem refusal={refusal} t={t} failed={t.createFailed}
                specific={(status, problem) => status === 409 && problem.existing_id ? (
                    <p>
                        {t.createExists}{" "}
                        <button type="button" className="link-btn" onClick={() => onOpenExisting(problem.existing_id as string, e164)}>{t.open}</button>
                    </p>
                ) : null} />
            <div className="create-actions">
                <button type="submit" className="btn-primary" disabled={saving || name.trim() === "" || !e164}>
                    {saving ? t.creating : hits.length > 0 ? t.createAnyway : t.create}
                </button>
                <button type="button" className="btn-sm" onClick={onCancel}>{t.cancel}</button>
            </div>
        </form>
    );
}
