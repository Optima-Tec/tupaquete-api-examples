// The branch step for a courier key: no list to choose from — the key creates in its own
// branch (naming another answers 403 branch_forbidden).

import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";
import type { WizardState } from "./types";

export function CourierBranchStep({ t, w }: { t: NewShipmentStrings; w: WizardState }) {
    const asOrigin = w.type === "delivery";
    return (
        <>
            <h3>{asOrigin ? t.nwStepPickup : t.nwStepDestination}</h3>
            <p className="hint-line">{asOrigin ? t.nwBranchHintPickup : t.nwBranchHintDest}</p>
            <div className="nw-box">
                <div className="nw-field">
                    <span className="nw-label">{t.nwCourierBranchLabel}</span>
                    <div className="nw-readonly">{t.nwCourierBranchValue}</div>
                    <span className="sub">{t.nwCourierBranchNote}</span>
                </div>
                {asOrigin && (
                    <div className="nw-field">
                        <span className="nw-label">{t.nwOriginLabel}</span>
                        <div className="nw-seg">
                            <button type="button" className="on">{NW_ICON.building}{t.nwOriginBranch}</button>
                        </div>
                        <span className="sub">{t.nwOriginBranchNote}</span>
                    </div>
                )}
            </div>
        </>
    );
}
