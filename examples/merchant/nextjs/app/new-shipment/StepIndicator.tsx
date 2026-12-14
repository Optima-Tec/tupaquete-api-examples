// The three dots over the wizard: done (green, clickable to go back), active (blue), ahead (grey).

import { Fragment } from "react";
import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";

interface StepIndicatorProps {
    t: NewShipmentStrings;
    step: number;
    onGoto: (step: number) => void;
}

export function StepIndicator({ t, step, onGoto }: StepIndicatorProps) {
    const labels = [t.nwStepPickup, t.nwStepDestination, t.nwStepDetails];
    const icons = [NW_ICON.mapPin, NW_ICON.navigation, NW_ICON.package];
    return (
        <div className="nw-steps">
            {labels.map((label, index) => {
                const n = index + 1;
                const state = n < step ? "done" : n === step ? "active" : "";
                return (
                    <Fragment key={label}>
                        {index > 0 && <span className={`nw-line${n <= step ? " done" : ""}`} />}
                        <button type="button" className={`nw-step ${state}`} disabled={state !== "done"} onClick={() => onGoto(n)}>
                            <span className="nw-dot">{state === "done" ? NW_ICON.check : icons[index]}</span>
                            <span className="label">{label}</span>
                        </button>
                    </Fragment>
                );
            })}
        </div>
    );
}
