// "Usar existente": search your directory (GET /v1/customers) or open the whole catalogue,
// pick a record, then one of its active addresses — the default one comes preselected.

import { problemText } from "./body";
import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";
import type { Customer } from "../directory/types";
import type { RecipientSearch } from "./useRecipientSearch";

interface ExistingPickerProps {
    t: NewShipmentStrings;
    customer: Customer | null;
    addressId: string;
    search: RecipientSearch;
    onPick: (customer: Customer | null) => void;
    onAddress: (addressId: string) => void;
}

function PickedRecord({ t, customer, addressId, onPick, onAddress }: Omit<ExistingPickerProps, "search"> & { customer: Customer }) {
    const addresses = customer.addresses.filter((a) => a.active !== false);
    return (
        <>
            <div className="nw-picked">
                {NW_ICON.check}
                <span className="grow"><strong>{customer.name}</strong> · <code>{customer.phone ?? ""}</code></span>
                <button type="button" className="nw-btn ghost" onClick={() => onPick(null)}>{t.nwChange}</button>
            </div>
            {addresses.length ? (
                <div className="nw-field">
                    <label htmlFor="nw-address">{t.nwPickAddress}</label>
                    <select id="nw-address" value={addressId} onChange={(event) => onAddress(event.target.value)}>
                        {!addressId && <option value="">{t.nwAddressPh}</option>}
                        {addresses.map((a) => (
                            <option key={a.id} value={a.id}>{a.address_text}{a.is_default ? ` · ${t.nwDefault}` : ""}</option>
                        ))}
                    </select>
                </div>
            ) : <div className="nw-dash">{t.nwNoAddresses}</div>}
        </>
    );
}

function Results({ t, search, onPick }: Pick<ExistingPickerProps, "t" | "search" | "onPick">) {
    if (search.searching) return <div className="spinner" role="status" style={{ margin: "1rem auto" }} />;
    if (search.error) return <div className="nw-error">{problemText(t, search.error)}</div>;
    if (!search.searched) return <div className="nw-dash">{t.nwSearchEmpty}</div>;
    if (!search.results.length) return <div className="nw-dash">{t.nwNoResults}</div>;
    return (
        <div className="nw-results">
            {search.results.map((c) => (
                <button type="button" key={c.id} className="nw-result" onClick={() => onPick(c)}>
                    {NW_ICON.bookUser}
                    <span>
                        <span className="name">{c.name}</span>
                        <span className="meta"><code>{c.phone ?? ""}</code><span>{t.nwReceives(c.shipments ? c.shipments.received : 0)}</span></span>
                    </span>
                </button>
            ))}
        </div>
    );
}

export function ExistingPicker(props: ExistingPickerProps) {
    const { t, customer, search } = props;
    if (customer) return <PickedRecord {...props} customer={customer} />;
    return (
        <>
            <div style={{ display: "flex", gap: ".5rem" }}>
                <div className="nw-field nw-search" style={{ flex: 1 }}>
                    {NW_ICON.search}
                    <input type="text" autoComplete="off" placeholder={t.nwSearchPh} value={search.q} onChange={(event) => search.type(event.target.value)} />
                </div>
                <button type="button" className="nw-btn" style={{ borderColor: "var(--line)", background: "var(--rt-row-alt)", color: "var(--text)" }}
                    onClick={search.catalog}>{NW_ICON.bookUser}{t.nwCatalog}</button>
            </div>
            <Results t={t} search={search} onPick={props.onPick} />
        </>
    );
}
