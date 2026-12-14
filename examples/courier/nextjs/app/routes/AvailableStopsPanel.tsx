// «Aprobar ruta»'s left column: the stops still to route (the ones already chosen are left out),
// then — when there are none — why, the problem with a retry, the spinner, or «Cargar más» while
// the API says there is more. Dropping a chosen stop here takes it off the route.

import { RB_MAX_STOPS } from "./builder-logic";
import type { BuilderView } from "./builder-view";
import { AvailableStopCard } from "./AvailableStopCard";
import { problemText } from "./format";
import type { RouteBuilderModel } from "./useRouteBuilder";

export function AvailableStopsPanel({ view, builder }: { view: BuilderView; builder: RouteBuilderModel }) {
    const { t, b } = view;
    const { available: list, state, search, drag } = builder;
    const rows = list.rows.filter((row) => !state.selected.some((s) => s.id === row.id));
    const full = state.selected.length >= RB_MAX_STOPS;
    const noneLeft = list.loaded && !list.loading && !rows.length && !list.error;
    return (
        <div>
            <div className="rb-col-head"><span>{b.rbAvailable}</span><span className="rb-count amber">{rows.length}{list.hasMore ? "+" : ""}</span></div>
            <div className={`rb-box${drag.over === "available" ? " over" : ""}`} id="rb-available" {...drag.box("available")}>
                {rows.map((stop) => (
                    <AvailableStopCard key={stop.id} view={view} stop={stop} q={search.q} full={full} onAdd={builder.add}
                        onDragStart={(event) => drag.start({ kind: "add", id: stop.id }, event)} onDragEnd={drag.end} />
                ))}
                {noneLeft && <div className="rb-box-empty"><strong>{b.rbNoResults}</strong><span>{search.q ? b.rbNoMatch : b.rbAllTaken}</span></div>}
                {list.error && (
                    <div className="rb-box-empty">
                        {problemText(t, list.error)}
                        <button type="button" className="btn-sm" onClick={builder.reloadStops}>{t.rtRetry}</button>
                    </div>
                )}
                {list.loading && <div className="spinner" role="status" />}
                {list.hasMore && !list.loading && (
                    <div className="rt-more"><button type="button" className="rt-btn sm" onClick={list.loadMore}>{t.rtLoadMore}</button></div>
                )}
            </div>
        </div>
    );
}
