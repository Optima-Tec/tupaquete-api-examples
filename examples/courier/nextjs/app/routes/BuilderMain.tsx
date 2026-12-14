// «Aprobar ruta»'s body under the search: the notices (the route created, or the refusal) and
// then — until a driver is chosen, or while there is no stop at all to route — the empty box
// that says why, otherwise the two columns.

import { AvailableStopsPanel } from "./AvailableStopsPanel";
import { BuilderCreated } from "./BuilderCreated";
import { BuilderEmpty } from "./BuilderEmpty";
import { BuilderProblem } from "./BuilderProblem";
import type { BuilderView } from "./builder-view";
import { SelectedStopsPanel } from "./SelectedStopsPanel";
import type { RouteBuilderModel } from "./useRouteBuilder";

interface BuilderMainProps {
    view: BuilderView;
    builder: RouteBuilderModel;
    onOpen: (routeId: string) => void;
}

function Columns({ view, builder }: { view: BuilderView; builder: RouteBuilderModel }) {
    const { b } = view;
    const { available: list, state, search } = builder;
    if (!state.driverId) return <BuilderEmpty title={b.rbNoDriverTitle} hint={b.rbNoDriverHint} />;
    if (list.loaded && !list.error && !list.rows.length && !search.q && !state.selected.length) {
        return <BuilderEmpty title={b.rbNoStopsTitle} hint={b.rbNoStopsHint} />;
    }
    return (
        <div className="rb-grid">
            <AvailableStopsPanel view={view} builder={builder} />
            <SelectedStopsPanel view={view} builder={builder} />
        </div>
    );
}

export function BuilderMain({ view, builder, onOpen }: BuilderMainProps) {
    const { created, problem, dropped } = builder.state;
    return (
        <div>
            {created && <BuilderCreated b={view.b} created={created} onOpen={onOpen} />}
            {problem && <BuilderProblem view={view} problem={problem} onReload={builder.reloadStops} />}
            {dropped && <p className="rb-note warn rb-dropped" role="status">{view.b.rbDropped(dropped.stops, dropped.pickup)}</p>}
            <Columns view={view} builder={builder} />
        </div>
    );
}
