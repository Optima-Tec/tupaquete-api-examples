"use client";

// The customers directory demo — the admin panel's "Customers" screen, control by control,
// on top of the API: search, list, one record, "New customer" and "Add address". It only
// ever calls our own Route Handlers (app/api/customers/**): the signing secret stays on
// the server.

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ApiTools } from "../api-log/ApiTools";
import "./directory.css";
import { AddAddressDialog } from "./AddAddressDialog";
import type { AddAddressState } from "./AddressPicker";
import { AddressPreviewDialog } from "./AddressPreviewDialog";
import { serverDemos, updateAddress, type AddressChange } from "./api";
import { CreateCustomerForm } from "./CreateCustomerForm";
import { CustomerDetail } from "./CustomerDetail";
import { CustomerList } from "./CustomerList";
import { DEMO_CUSTOMERS } from "./demo";
import { Legend } from "./Legend";
import { searchFilters } from "./phone";
import { DIRECTORY } from "./strings";
import type { Actor, CustomerAddress, Lang, WriteRefusal } from "./types";
import { useCustomerList } from "./useCustomerList";
import { useCustomerRecord } from "./useCustomerRecord";
import { DEMO_NOTICE } from "../demo-notice";

/** Below this width the detail sits under the list, as in the admin panel on a phone. */
const NARROW = 860;

export function Directory({ lang, actor }: { lang: Lang; actor: Actor }) {
    const t = DIRECTORY[lang];
    const [text, setText] = useState("");
    const [typed, setTyped] = useState("");
    const [demo, setDemo] = useState(false);
    const [demos, setDemos] = useState<string[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [creating, setCreating] = useState(false);
    const [flash, setFlash] = useState<string | null>(null);
    const [preview, setPreview] = useState<CustomerAddress | null>(null);
    const [adding, setAdding] = useState(false);
    const [changing, setChanging] = useState<string | null>(null);
    const [changeError, setChangeError] = useState<WriteRefusal | null>(null);
    const detailRef = useRef<HTMLElement>(null);

    // Which writes this server forwards: the buttons light up only for those.
    useEffect(() => { void serverDemos().then(setDemos); }, []);
    // Filters as you type, like the admin's box: a phone at once, a name from three letters.
    useEffect(() => {
        const timer = setTimeout(() => setTyped(text), 300);
        return () => clearTimeout(timer);
    }, [text]);

    // On a phone the detail sits under the list: bring it into view when another one opens.
    const panelKey = creating ? "new" : selectedId;
    useEffect(() => {
        if (panelKey !== null && window.innerWidth <= NARROW) {
            detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }, [panelKey]);

    const filters = searchFilters(typed);
    const list = useCustomerList(filters, !demo);
    const open = useCustomerRecord(selectedId, demo ? DEMO_CUSTOMERS : null);

    const canCreate = demos.includes("customers:create") && !demo;
    const add: AddAddressState = demo
        ? { live: false, why: t.addrDemo }
        : demos.includes("customers:addresses:create") ? { live: true, why: "" } : { live: false, why: t.addrUnsupported };
    const change: AddAddressState = demo
        ? { live: false, why: t.changeDemo }
        : demos.includes("customers:addresses:update") ? { live: true, why: "" } : { live: false, why: t.changeUnsupported };

    /** One change of one address; the record is re-read so the picker shows what the API answered. */
    async function changeAddress(address: CustomerAddress, fields: AddressChange) {
        if (!open.record || changing) return;
        setChanging(address.id);
        setChangeError(null);
        setFlash(null);
        const result = await updateAddress(open.record.id, address.id, fields);
        setChanging(null);
        if (!result.data) {
            setChangeError({ status: result.status, problem: result.problem });
            return;
        }
        setFlash("is_default" in fields ? t.changeDefaultSet : fields.active ? t.changeOn : t.changeOff);
        open.refresh();
    }

    function errorText(refusal: WriteRefusal): string {
        if (refusal.status === 0) return t.offline;
        if (refusal.status === 503 && refusal.problem?.code === "not_configured") return t.setup;
        if (refusal.status === 401) return `${t.unauthorized} ${refusal.problem?.detail ?? ""}`;
        return refusal.problem?.detail || t.loadError;
    }

    /** Show a record where it can be seen: the list filtered on its phone, the record open. */
    const showRecord = useCallback((id: string, phone: string | null, message: string) => {
        setCreating(false);
        setDemo(false);
        setText(phone ?? "");
        setTyped(phone ?? "");
        setSelectedId(id);
        setFlash(message);
    }, []);

    function select(id: string) {
        setCreating(false);
        setFlash(null);
        setChangeError(null);
        setSelectedId(id);
    }

    function enterDemo() {
        setDemo(true);
        setText("");
        setTyped("");
        setSelectedId(null);
        setCreating(false);
        setFlash(null);
    }

    function leaveDemo() {
        setDemo(false);
        setSelectedId(null);
    }

    function search(event: FormEvent) {
        event.preventDefault();
        setTyped(text);
        list.reload();
    }

    let detail = null;
    if (creating) {
        detail = (
            <CreateCustomerForm t={t} actor={actor} onCancel={() => setCreating(false)}
                onCreated={(record) => showRecord(record.id, record.phone, t.created(record.name))}
                onOpenExisting={(id, phone) => showRecord(id, phone, t.openedExisting)} />
        );
    } else if (open.loading) {
        detail = <div className="spinner" role="status" />;
    } else if (open.error) {
        detail = <div className="dir-empty">{errorText(open.error)}</div>;
    } else if (open.record) {
        detail = (
            <CustomerDetail t={t} actor={actor} record={open.record} sameNumber={open.sameNumber} add={add}
                change={change} changing={changing} changeError={changeError} errorText={errorText}
                onClose={() => setSelectedId(null)} onAddAddress={() => setAdding(true)} onChange={(address, fields) => void changeAddress(address, fields)}
                onPreview={setPreview} />
        );
    }

    return (
        <div>
            <form className="search dir-search" onSubmit={search}>
                <input value={text} placeholder={t.placeholder} autoComplete="off" spellCheck={false}
                    onChange={(event) => { setFlash(null); setText(event.target.value); }} />
                <button type="button" className="btn-outline" disabled={!canCreate || creating}
                    title={demo ? t.createDemo : canCreate ? "" : t.createUnsupported}
                    onClick={() => { setCreating(true); setSelectedId(null); setFlash(null); }}>
                    + {t.new}
                </button>
            </form>
            <p className={`hint${filters === null ? " warn" : ""}`}>
                {filters === null ? t.tooShort : t.hint} · <a onClick={enterDemo}>{t.demoLink}</a>
            </p>
            <ApiTools lang={lang} screen="customers" isDemo={demo}
                legend={<><p className="notice">{t.banner}</p><Legend t={t} actor={actor} /></>} />
            {demo && <p className="notice demo"><strong>{t.demoText}</strong> · <a onClick={leaveDemo}>{t.demoBack}</a><br />{DEMO_NOTICE[lang]}</p>}
            {flash && <p className="notice demo" role="status">{flash}</p>}

            <div className="dir-grid">
                <CustomerList t={t} actor={actor} rows={demo ? DEMO_CUSTOMERS : list.rows} selectedId={selectedId}
                    loading={!demo && list.loading} hasMore={!demo && list.hasMore} error={demo ? null : list.error}
                    isCatalog={Object.keys(filters ?? {}).length === 0} errorText={errorText}
                    onSelect={select} onLoadMore={list.loadMore} onRetry={list.reload} />
                {detail && <section ref={detailRef} className="dir-panel">{detail}</section>}
            </div>

            {preview && <AddressPreviewDialog t={t} address={preview} onClose={() => setPreview(null)} />}
            {adding && open.record && (
                <AddAddressDialog t={t} record={open.record} onClose={() => setAdding(false)}
                    onSaved={(status) => {
                        setAdding(false);
                        setFlash(status === 201 ? t.addrCreated : t.addrExisting);
                        open.refresh();
                    }} />
            )}
        </div>
    );
}
