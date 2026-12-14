"use client";

// The left column: the records of the current search, and the next page loading itself
// when the end of the list scrolls into view — the admin panel's catalogue pattern.

import { useEffect, useRef } from "react";
import { BookIcon } from "./icons";
import type { DirectoryStrings } from "./strings";
import type { Actor, Customer, WriteRefusal } from "./types";

interface CustomerListProps {
    t: DirectoryStrings;
    actor: Actor;
    rows: Customer[];
    selectedId: string | null;
    loading: boolean;
    hasMore: boolean;
    error: WriteRefusal | null;
    /** The whole catalogue is on screen (no search typed): "no customers yet" rather than "no match". */
    isCatalog: boolean;
    errorText: (refusal: WriteRefusal) => string;
    onSelect: (id: string) => void;
    onLoadMore: () => void;
    onRetry: () => void;
}

export function CustomerList(props: CustomerListProps) {
    const { t, actor, rows, selectedId, loading, hasMore, error, isCatalog } = props;
    const sentinel = useRef<HTMLLIElement>(null);
    const loadMore = useRef(props.onLoadMore);
    loadMore.current = props.onLoadMore;

    useEffect(() => {
        const target = sentinel.current;
        if (!target || !("IntersectionObserver" in window)) return;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) loadMore.current();
        }, { root: target.closest(".dir-list"), rootMargin: "200px" });
        observer.observe(target);
        return () => observer.disconnect();
    }, [hasMore, loading, rows.length]);

    // "N records on this number", counted over what is loaded — the open record asks the API.
    const onPhone = new Map<string, number>();
    for (const row of rows) if (row.phone) onPhone.set(row.phone, (onPhone.get(row.phone) ?? 0) + 1);

    return (
        <section className="dir-panel">
            {error && (
                <div className="dir-empty">
                    {props.errorText(error)}
                    {error.problem?.request_id && <div className="rid">request_id: {error.problem.request_id}</div>}
                    <div style={{ marginTop: ".6rem" }}>
                        <button type="button" className="btn-sm" onClick={props.onRetry}>{t.retry}</button>
                    </div>
                </div>
            )}
            {!loading && !error && rows.length === 0 && (
                <div className="dir-empty">{isCatalog ? t.catalogEmpty : t.noResults}</div>
            )}
            <ul className="dir-list">
                {rows.map((row) => {
                    const dupes = row.phone ? onPhone.get(row.phone) ?? 1 : 1;
                    return (
                        <li key={row.id}>
                            <button type="button" className={`dir-row${row.id === selectedId ? " selected" : ""}`}
                                onClick={() => props.onSelect(row.id)}>
                                <span className="dir-avatar"><BookIcon /></span>
                                <span className="dir-main">
                                    <span className="dir-name">{row.name}</span>
                                    <span className="dir-sub">
                                        {row.phone ? <span className="dir-phone">{row.phone}</span> : <span>{t.noPhone}</span>}
                                        <span className="dir-counts" title={t.countsTitle}>{t.counts(row.shipments.received, row.shipments.sent)}</span>
                                        {actor === "courier" && (
                                            <span className="badge merchant">{row.merchant ? row.merchant.name : t.walkIn}</span>
                                        )}
                                        {dupes > 1 && <span className="badge warn" title={t.duplicateTitle}>{t.duplicateBadge(dupes)}</span>}
                                    </span>
                                </span>
                            </button>
                        </li>
                    );
                })}
                {hasMore && !loading && <li className="dir-sentinel" ref={sentinel} aria-hidden="true" />}
                {loading && <li className="dir-sentinel"><div className="spinner" role="status" style={{ margin: ".8rem auto" }} /></li>}
            </ul>
        </section>
    );
}
