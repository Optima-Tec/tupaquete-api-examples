// The details step: where from and where to, order_ref (required, prefilled with a UUID),
// external_ref, priority, notes, POD and PIN, and the package. The exact JSON body
// POST /v1/shipments would take opens from the button beside "Crear Envío" (WizardNav).

import type { Actor } from "../directory/types";
import { personSummary } from "./body";
import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";
import type { Branch, ShipmentDetails } from "./types";
import type { Wizard } from "./useWizard";

type NumberField = "weight_g" | "length_cm" | "width_cm" | "height_cm" | "declared";

function NumberInput({ field, label, details, onChange }: {
    field: NumberField; label: string; details: ShipmentDetails; onChange: Wizard["setDetail"];
}) {
    return (
        <div className="nw-field">
            <label htmlFor={`nw-${field}`}>{label}</label>
            <input id={`nw-${field}`} type="number" min={field === "declared" ? 0 : 1} step={1}
                value={details[field]} onChange={(event) => onChange(field, event.target.value)} />
        </div>
    );
}

/** Weight, size and declared value. */
function PackageFields({ t, wizard }: { t: NewShipmentStrings; wizard: Wizard }) {
    const props = { details: wizard.w.details, onChange: wizard.setDetail };
    return (
        <div className="nw-field">
            <span className="nw-label">{t.nwPackage}</span>
            <div className="nw-grid4">
                <NumberInput field="weight_g" label={t.nwWeight} {...props} />
                <NumberInput field="length_cm" label={t.nwLength} {...props} />
                <NumberInput field="width_cm" label={t.nwWidth} {...props} />
                <NumberInput field="height_cm" label={t.nwHeight} {...props} />
            </div>
            <div className="nw-grid2" style={{ marginTop: ".4rem" }}><NumberInput field="declared" label={t.nwDeclared} {...props} /></div>
        </div>
    );
}

function Checks({ t, wizard }: { t: NewShipmentStrings; wizard: Wizard }) {
    const { w, setDetail } = wizard;
    return (
        <div className="nw-box nw-checks">
            <label><input type="checkbox" checked={w.details.pod} onChange={(event) => setDetail("pod", event.target.checked)} />{t.nwPod}</label>
            {w.type === "delivery" ? <>
                <label><input type="checkbox" checked={w.details.pin} onChange={(event) => setDetail("pin", event.target.checked)} />{t.nwPin}</label>
                {w.details.pin && <p className="note">{t.nwPinNote}</p>}
            </> : <>
                <label style={{ opacity: 0.5 }}><input type="checkbox" disabled />{t.nwPin}</label>
                <p className="note">{t.nwPinPickup}</p>
            </>}
        </div>
    );
}

/** "Sucursal Central" — or, for a courier key with no branch named, the key's own. */
function branchText(t: NewShipmentStrings, w: Wizard["w"], branches: Branch[], actor: Actor): string {
    const branch = branches.find((b) => b.slug === w.branch);
    if (actor === "courier" && !branch && !w.branch) return t.nwCourierBranchValue;
    return t.nwAtBranch(branch ? branch.name : w.branch);
}

interface DetailsStepProps {
    t: NewShipmentStrings;
    wizard: Wizard;
    branches: Branch[];
    actor: Actor;
}

export function DetailsStep({ t, wizard, branches, actor }: DetailsStepProps) {
    const { w, setDetail } = wizard;
    const d = w.details;
    const atBranch = branchText(t, w, branches, actor);
    const from = w.type === "delivery" ? (w.origin === "merchant" ? t.nwYourMerchant : atBranch) : personSummary(w, t.nwWhatsapp);
    const to = w.type === "delivery" ? personSummary(w, t.nwWhatsapp) : atBranch;
    return (
        <>
            <h3>{t.nwStepDetails}</h3>
            <p className="hint-line">{t.nwDetailsHint}</p>
            <div className="nw-summary">
                <div>{NW_ICON.mapPin}<span><span className="k">{t.nwSumPickup}</span> {from}</span></div>
                <div>{NW_ICON.navigation}<span><span className="k">{t.nwSumDestination}</span> {to}</span></div>
            </div>
            <div className="nw-field">
                <label htmlFor="nw-order">{t.nwOrderRef}</label>
                <input id="nw-order" maxLength={255} value={d.order_ref} onChange={(event) => setDetail("order_ref", event.target.value)} />
                <span className="sub">{t.nwOrderRefSub}</span>
            </div>
            <div className="nw-grid2">
                <div className="nw-field">
                    <label htmlFor="nw-ext">{t.nwExternalRef}</label>
                    <input id="nw-ext" maxLength={255} placeholder={t.nwExternalRefPh} value={d.external_ref} onChange={(event) => setDetail("external_ref", event.target.value)} />
                </div>
                <div className="nw-field">
                    <label htmlFor="nw-priority">{t.nwPriority}</label>
                    <select id="nw-priority" value={d.priority} onChange={(event) => setDetail("priority", event.target.value)}>
                        {Object.entries(t.nwPriorities).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </div>
            </div>
            <div className="nw-field">
                <label htmlFor="nw-notes">{t.nwNotes}</label>
                <textarea id="nw-notes" rows={2} maxLength={1000} placeholder={t.nwNotesPh} value={d.notes} onChange={(event) => setDetail("notes", event.target.value)} />
            </div>
            <Checks t={t} wizard={wizard} />
            <PackageFields t={t} wizard={wizard} />
        </>
    );
}
