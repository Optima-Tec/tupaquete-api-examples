// «Aprobar ruta»'s header: the title, the driver (the active ones, with their vehicle — it glows
// until one is chosen) and the approve button, disabled until there is a driver and a stop.
// With the sample data it stays disabled and dashed: nothing is created from it.

import { RB_ICON } from "./builder-icons";
import { RB_VEHICLE_EMOJI } from "./builder-logic";
import type { BuilderView } from "./builder-view";
import { RT_ICON } from "./icons";
import type { RouteBuilderModel } from "./useRouteBuilder";

export function BuilderHead({ view, builder }: { view: BuilderView; builder: RouteBuilderModel }) {
    const { b, isDemo } = view;
    const { driverId, selected, submitting } = builder.state;
    const ready = Boolean(driverId) && selected.length > 0 && !submitting && !isDemo;
    const why = isDemo ? b.rbDemoCreate : !driverId ? b.rbAssignDriver : undefined;
    return (
        <div className="rt-card-head rb-head">
            <div className="rb-title"><h2>{RB_ICON.route}{b.rbTitle}</h2><p>{b.rbSubtitle}</p></div>
            <span className="grow" />
            <select className={`rt-filter rb-driver${driverId ? "" : " glow"}`} aria-label={b.rbAssignDriver}
                value={driverId} onChange={(event) => builder.setDriver(event.target.value)}>
                <option value="">{b.rbSelectDriver}</option>
                {builder.drivers.map((driver) => (
                    <option key={driver.id} value={driver.id}>{`${RB_VEHICLE_EMOJI[driver.vehicle_type] ?? ""} ${driver.name}`}</option>
                ))}
            </select>
            <button type="button" className={`rt-btn primary${isDemo ? " rt-gap" : ""}`} disabled={!ready} title={why} onClick={builder.approve}>
                {submitting ? <><span className="rb-spin" />{b.rbLoading}</> : <>{RT_ICON.check}{b.rbApprove}</>}
            </button>
        </div>
    );
}
