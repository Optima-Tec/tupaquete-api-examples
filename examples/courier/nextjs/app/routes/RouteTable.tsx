// A routes table — the live one or the history: the rows, then the problem (with a retry),
// the empty text, the spinner, or "Cargar más" while the API says there is more.

import type { ReactNode } from "react";
import type { RouteDetail } from "./types";
import { problemText } from "./format";
import { RouteRow } from "./RouteRow";
import type { RouteListView } from "./useRouteList";
import type { RouteView } from "./view";

interface RouteTableProps {
    list: RouteListView;
    emptyText: string;
    view: RouteView;
    openId: string | null;
    openDetail: RouteDetail | null;
    /** The open row's content (the timeline and the map). */
    expanded: ReactNode;
    onToggle: (id: string) => void;
}

export function RouteTable({ list, emptyText, view, openId, openDetail, expanded, onToggle }: RouteTableProps) {
    const { t } = view;
    const empty = !list.loading && list.loaded && list.rows.length === 0 && !list.error;
    return (
        <>
            <table className="rt-table">
                <thead><tr><th>{t.rtColRoute}</th><th className="status">{t.rtColStatus}</th></tr></thead>
                <tbody>
                    {list.rows.map((route) => (
                        <RouteRow key={route.id} route={route} view={view} open={openId === route.id}
                            detail={openId === route.id ? openDetail : null} onToggle={() => onToggle(route.id)}>
                            {openId === route.id ? expanded : null}
                        </RouteRow>
                    ))}
                </tbody>
            </table>
            {list.error && (
                <div className="rt-empty">
                    {problemText(t, list.error)}
                    {list.error.problem?.request_id && <div className="rid">request_id: {list.error.problem.request_id}</div>}
                    <div style={{ marginTop: ".6rem" }}>
                        <button type="button" className="btn-sm" onClick={list.reload}>{t.rtRetry}</button>
                    </div>
                </div>
            )}
            {empty && <div className="rt-empty">{emptyText}</div>}
            {list.loading && <div className="spinner" role="status" />}
            {list.hasMore && !list.loading && (
                <div className="rt-more"><button type="button" className="rt-btn" onClick={list.loadMore}>{t.rtLoadMore}</button></div>
            )}
        </>
    );
}
