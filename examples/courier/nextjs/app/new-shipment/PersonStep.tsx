// The person step: the recipient of a delivery, or where a pickup is collected — a record of
// your directory, one typed in with a map pin, or a location requested by WhatsApp.

import type { Customer } from "../directory/types";
import { ExistingPicker } from "./ExistingPicker";
import { NW_ICON } from "./icons";
import { InlinePerson } from "./InlinePerson";
import type { NewShipmentStrings } from "./strings";
import type { PersonMode } from "./types";
import type { RecipientSearch } from "./useRecipientSearch";
import type { Wizard } from "./useWizard";

interface PersonStepProps {
    t: NewShipmentStrings;
    wizard: Wizard;
    search: RecipientSearch;
}

/** The default active address is preselected, as the admin's wizard does. */
function preferredAddress(customer: Customer | null): string {
    const active = customer ? customer.addresses.filter((a) => a.active !== false) : [];
    return (active.find((a) => a.is_default) ?? active[0])?.id ?? "";
}

export function PersonStep({ t, wizard, search }: PersonStepProps) {
    const { w, patch } = wizard;
    const modes: [PersonMode, string, string][] = [["existing", t.nwUseExisting, ""], ["new", t.nwCreateNew, ""], ["request", t.nwRequestLocation, "amber"]];
    const delivery = w.type === "delivery";
    return (
        <>
            <h3>{delivery ? t.nwStepDestination : t.nwStepPickup}</h3>
            <p className="hint-line">{delivery ? t.nwWhereTo : t.nwWhereFrom}</p>
            <div className="nw-seg">
                {modes.map(([mode, label, tone]) => (
                    <button type="button" key={mode} className={w.mode === mode ? `on ${tone}`.trim() : ""} onClick={() => patch({ mode })}>
                        {mode === "request" && NW_ICON.mapPinned}{label}
                    </button>
                ))}
            </div>
            {w.mode === "existing" ? (
                <ExistingPicker t={t} customer={w.customer} addressId={w.addressId} search={search}
                    onPick={(customer) => patch({ customer, addressId: preferredAddress(customer) })}
                    onAddress={(addressId) => patch({ addressId })} />
            ) : (
                <InlinePerson t={t} mode={w.mode} person={w.inline} onChange={wizard.setInline} />
            )}
        </>
    );
}
