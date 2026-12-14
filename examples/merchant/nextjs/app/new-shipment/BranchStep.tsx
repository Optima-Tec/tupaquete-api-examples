// The branch step for a merchant key: which of the courier's branches the shipment leaves
// from (a delivery) or arrives at (a pickup) — GET /v1/branches — and, for a delivery, whether
// the package is at the branch already or is collected at the store. A courier key has its
// own step (CourierBranchStep).

import { problemText } from "./body";
import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";
import type { Origin, WizardState } from "./types";
import type { Branches } from "./useBranches";

interface BranchStepProps {
    t: NewShipmentStrings;
    w: WizardState;
    branches: Branches;
    onBranch: (slug: string) => void;
    onOrigin: (origin: Origin) => void;
}

function BranchSelect({ t, w, branches, onBranch }: Omit<BranchStepProps, "onOrigin">) {
    if (branches.loading) return <div className="spinner" role="status" style={{ margin: "1rem auto" }} />;
    if (branches.error) {
        const rid = branches.error.problem?.request_id;
        return <div className="nw-error">{problemText(t, branches.error)}{rid ? ` · request_id: ${rid}` : ""}</div>;
    }
    const picked = branches.list.find((b) => b.slug === w.branch);
    return (
        <div className="nw-field">
            <label htmlFor="nw-branch">{w.type === "delivery" ? t.nwBranchLabelPickup : t.nwBranchLabelDest}</label>
            <select id="nw-branch" value={w.branch} onChange={(event) => onBranch(event.target.value)}>
                {!w.branch && <option value="">{t.nwBranchPlaceholder}</option>}
                {branches.list.map((b) => (
                    <option key={b.id} value={b.slug} disabled={!b.active}>{b.name}{b.active ? "" : ` (${t.nwBranchInactive})`}</option>
                ))}
            </select>
            {picked && <span className="sub">{t.nwBranchMeta(picked.slug, picked.timezone)}</span>}
        </div>
    );
}

export function BranchStep(props: BranchStepProps) {
    const { t, w, onOrigin } = props;
    const asOrigin = w.type === "delivery";
    return (
        <>
            <h3>{asOrigin ? t.nwStepPickup : t.nwStepDestination}</h3>
            <p className="hint-line">{asOrigin ? t.nwBranchHintPickup : t.nwBranchHintDest}</p>
            <div className="nw-box">
                <BranchSelect {...props} />
                {asOrigin && (
                    <div className="nw-field">
                        <span className="nw-label">{t.nwOriginLabel}</span>
                        <div className="nw-seg">
                            <button type="button" className={w.origin === "branch" ? "on" : ""} aria-pressed={w.origin === "branch"} onClick={() => onOrigin("branch")}>{NW_ICON.building}{t.nwOriginBranch}</button>
                            <button type="button" className={w.origin === "merchant" ? "on" : ""} aria-pressed={w.origin === "merchant"} onClick={() => onOrigin("merchant")}>{NW_ICON.store}{t.nwOriginMerchant}</button>
                        </div>
                        <span className="sub">{w.origin === "merchant" ? t.nwOriginMerchantNote : t.nwOriginBranchNote}</span>
                    </div>
                )}
            </div>
        </>
    );
}
