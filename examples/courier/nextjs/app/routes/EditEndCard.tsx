// "Punto final de la ruta" for the route on screen, as the admin's edit panel shows it: back to the
// branch, end at one of its stops (one already done counts), or an open route. A pickup on the route
// forces the round trip unless the switch sends the end chosen for the API to correct; and before a
// save that would close the route, the admin's amber notice.

import type { BuilderStrings } from "./builder-strings";
import { closesRoute, collects, type DrawnStop } from "./edit-logic";
import { ED_ICON } from "./edit-icons";
import type { EditStrings } from "./edit-strings";
import type { EndMode } from "./types";
import type { EditModel } from "./useRouteEdit";

function EndRadio({ mode, label, checked, off, onPick }: { mode: EndMode; label: string; checked: boolean; off: boolean; onPick: (mode: EndMode) => void }) {
    return (
        <label className={`rb-radio${off ? " off" : ""}`}>
            <input type="radio" name="ed-end" value={mode} checked={checked} disabled={off} onChange={() => onPick(mode)} />{label}
        </label>
    );
}

function AnyEndSwitch({ b, edit }: { b: BuilderStrings; edit: EditModel }) {
    return (
        <>
            <p className="rb-note warn">{b.rbPickupHint}</p>
            <label className="rb-switch">
                <input type="checkbox" checked={edit.anyEnd} onChange={(event) => edit.setAnyEnd(event.target.checked)} /><span>{b.rbAnyEnd}</span>
            </label>
            {edit.anyEnd && <p className="rb-note">{b.rbRulesNote}</p>}
        </>
    );
}

export function EditEndCard({ b, e, edit }: { b: BuilderStrings; e: EditStrings; edit: EditModel }) {
    const customers: DrawnStop[] = edit.stops.filter((stop) => !stop.return_to_base);
    const pickup = customers.some(collects);
    const locked = pickup && !edit.anyEnd;
    const { mode, final_stop_id: finalId } = edit.buffer.end;
    const pick = (next: EndMode) => edit.setEnd({ mode: next, final_stop_id: next === "end_at_stop" ? finalId : null });
    const radio = (value: EndMode, label: string) => (
        <EndRadio mode={value} label={label} checked={mode === value} off={locked && value !== "round_trip"} onPick={pick} />
    );
    const closes = edit.base ? closesRoute(edit.base, edit.buffer, customers) : "";
    return (
        <fieldset className="rb-end ed-end">
            <legend>{b.rbEndMode}</legend>
            {radio("round_trip", b.rbRoundTrip)}
            {radio("end_at_stop", b.rbEndAtStop)}
            {mode === "end_at_stop" && (
                <div className="rb-final-pick">
                    <select className="rt-filter" aria-label={b.rbSelectFinal} value={finalId ?? ""}
                        onChange={(event) => edit.setEnd({ mode: "end_at_stop", final_stop_id: event.target.value || null })}>
                        <option value="">{b.rbSelectFinal}</option>
                        {customers.map((stop) => <option key={stop.id} value={stop.id}>{stop.address_text}</option>)}
                    </select>
                </div>
            )}
            {radio("open_path", b.rbOpenPath)}
            {mode === "open_path" && <p className="rb-note">{b.rbOpenPathHint}</p>}
            {pickup && <AnyEndSwitch b={b} edit={edit} />}
            {closes && <p className="rb-warning" role="status">{ED_ICON.alert}<span>{closes === "end" ? e.edCloseByEnd : e.edCloseByStops}</span></p>}
        </fieldset>
    );
}
