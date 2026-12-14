// «Cambiar conductor» in an assigned route's "Línea de ruta": live where the server forwards
// PUT /v1/routes/{id}/driver (its "routes:driver" demo) and the sample data is off; otherwise
// a gap (the sample data says so in its tooltip). After a change, the pill next to it.

import type { DriverChangeStrings } from "./driver-change-strings";
import { gapTitle } from "./gaps";
import { RT_ICON } from "./icons";
import type { RouteDetail } from "./types";
import type { DriverChangeModel } from "./useDriverChange";
import type { RouteView } from "./view";

/** What the button needs besides the route: its texts, whether the server forwards the PUT, and the popup's state. */
export interface DriverChangeView {
    rd: DriverChangeStrings;
    canChange: boolean;
    model: DriverChangeModel;
}

export function ChangeDriverButton({ route, view, change }: { route: RouteDetail; view: RouteView; change: DriverChangeView }) {
    const { t, isDemo } = view;
    const { rd, canChange, model } = change;
    const live = canChange && !isDemo;
    const title = !canChange ? gapTitle(t, "changeDriver") : isDemo ? rd.rdDemo : rd.rdTitle;
    return (
        <>
            <button type="button" className={`rt-btn ghost sm${live ? "" : " rt-gap"}`} disabled={!live} title={title}
                onClick={() => model.open(route.id)}>
                {RT_ICON.userSwap}{t.rtBtnChangeDriver}
            </button>
            {model.done?.routeId === route.id && <span className="rt-pill blue" role="status">{rd.rdDone(model.done.name)}</span>}
        </>
    );
}
