// «Aprobar ruta»'s right column: the route in order — «Optimizar» asks the API for the order
// once there are two stops — then the 25-stop cap, the optimizer's drive with what the API
// corrected (`warnings`), and how the route ends.
// Stops dropped here join the route, or move, at the place they are dropped on.

import { RB_MAX_STOPS } from "./builder-logic";
import type { BuilderView } from "./builder-view";
import { DriveNote } from "./DriveNote";
import { EndModeSelector } from "./EndModeSelector";
import { RT_ICON } from "./icons";
import { RouteWarnings } from "./RouteWarnings";
import { SelectedStopCard } from "./SelectedStopCard";
import type { RouteBuilderModel } from "./useRouteBuilder";

function OptimizeButton({ view, builder }: { view: BuilderView; builder: RouteBuilderModel }) {
    const { t, b, isDemo } = view;
    const { previewing } = builder.state;
    return (
        <button type="button" className={`rt-btn ghost sm rb-optimize${isDemo ? " rt-gap" : ""}`} disabled={previewing || isDemo}
            title={isDemo ? b.rbDemoCreate : undefined} onClick={builder.optimize}>
            {previewing ? <><span className="rb-spin" />{b.rbOptimizing}</> : <>{RT_ICON.sparkles}{t.rtBtnOptimize}</>}
        </button>
    );
}

export function SelectedStopsPanel({ view, builder }: { view: BuilderView; builder: RouteBuilderModel }) {
    const { b } = view;
    const { state, drag } = builder;
    const { selected } = state;
    return (
        <div>
            <div className="rb-col-head">
                <span>{b.rbSelected}</span><span className={`rb-count ${selected.length ? "blue" : "slate"}`}>{selected.length}</span>
                <span className="grow" />
                {selected.length >= 2 && <OptimizeButton view={view} builder={builder} />}
            </div>
            <div className={`rb-box${drag.over === "selected" ? " over" : ""}`} id="rb-selected" {...drag.box("selected")}>
                {selected.map((stop, index) => (
                    <SelectedStopCard key={stop.id} view={view} stop={stop} position={index + 1}
                        isFinal={state.endMode === "end_at_stop" && state.finalStopId === stop.id} onRemove={builder.remove}
                        onDragStart={(event) => drag.start({ kind: "move", id: stop.id }, event)} onDragEnd={drag.end} />
                ))}
                {!selected.length && <div className="rb-box-empty"><strong>{b.rbNoneSelected}</strong><span>{b.rbAddHint}</span></div>}
            </div>
            {selected.length >= RB_MAX_STOPS && <p className="rb-note warn">{b.rbMaxStops(RB_MAX_STOPS)}</p>}
            {state.drive && <><DriveNote view={view} drive={state.drive} /><RouteWarnings b={b} warnings={state.warnings} /></>}
            {selected.length > 0 && <EndModeSelector view={view} builder={builder} />}
        </div>
    );
}
