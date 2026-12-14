// "Punto final de la ruta": back to the branch, end at a chosen stop, or an open route. A stop
// with a pickup forces the round trip — the other two turn off, with the amber hint — unless the
// switch below it sends the end chosen anyway, to show how the API corrects it (`warnings`).

import { hasPickup } from "./builder-logic";
import type { BuilderStrings } from "./builder-strings";
import type { BuilderView } from "./builder-view";
import type { EndMode } from "./types";
import type { RouteBuilderModel } from "./useRouteBuilder";

interface EndRadioProps {
    mode: EndMode;
    label: string;
    checked: boolean;
    off: boolean;
    onPick: (mode: EndMode) => void;
}

function EndRadio({ mode, label, checked, off, onPick }: EndRadioProps) {
    return (
        <label className={`rb-radio${off ? " off" : ""}`}>
            <input type="radio" name="rb-end" value={mode} checked={checked} disabled={off} onChange={() => onPick(mode)} />{label}
        </label>
    );
}

/** Only with a pickup chosen: the admin's rule, or the end chosen sent as is for the API to correct. */
function AnyEndSwitch({ b, on, onToggle }: { b: BuilderStrings; on: boolean; onToggle: (on: boolean) => void }) {
    return (
        <>
            <p className="rb-note warn">{b.rbPickupHint}</p>
            <label className="rb-switch">
                <input type="checkbox" checked={on} onChange={(event) => onToggle(event.target.checked)} /><span>{b.rbAnyEnd}</span>
            </label>
            {on && <p className="rb-note">{b.rbRulesNote}</p>}
        </>
    );
}

export function EndModeSelector({ view, builder }: { view: BuilderView; builder: RouteBuilderModel }) {
    const { b } = view;
    const { selected, endMode, finalStopId, anyEnd } = builder.state;
    const pickup = hasPickup(selected);
    const locked = pickup && !anyEnd;
    const radio = (mode: EndMode, label: string) => (
        <EndRadio mode={mode} label={label} checked={endMode === mode} off={locked && mode !== "round_trip"} onPick={builder.setEndMode} />
    );
    return (
        <fieldset className="rb-end">
            <legend>{b.rbEndMode}</legend>
            {radio("round_trip", b.rbRoundTrip)}
            {radio("end_at_stop", b.rbEndAtStop)}
            {endMode === "end_at_stop" && (
                <div className="rb-final-pick">
                    <select className="rt-filter" aria-label={b.rbSelectFinal} value={finalStopId} onChange={(event) => builder.setFinalStop(event.target.value)}>
                        <option value="">{b.rbSelectFinal}</option>
                        {selected.map((stop) => <option key={stop.id} value={stop.id}>{stop.address_text}</option>)}
                    </select>
                </div>
            )}
            {radio("open_path", b.rbOpenPath)}
            {endMode === "open_path" && <p className="rb-note">{b.rbOpenPathHint}</p>}
            {pickup && <AnyEndSwitch b={b} on={anyEnd} onToggle={builder.setAnyEnd} />}
        </fieldset>
    );
}
