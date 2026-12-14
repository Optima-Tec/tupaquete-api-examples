// One shipment of the list, as the admin's accordion card: the tracking number with the order's own
// reference under it (order_ref, else external_ref — the receipt's rule), the person and
// the address, the status, the last update and a chevron — a click opens the detail — and,
// beside it, the printer that opens the receipt (disabled with sample data, or where the server
// does not forward the label).

import { formatDate, personOf } from "./format";
import { SH_ICON } from "./icons";
import { ShipmentDetail } from "./ShipmentDetail";
import type { ShipmentsStrings } from "./strings";
import type { Shipment } from "./types";

interface ShipmentCardProps {
    t: ShipmentsStrings;
    shipment: Shipment;
    open: boolean;
    printable: boolean;
    onToggle: (trackingNumber: string) => void;
    onPrint: (trackingNumber: string) => void;
}

export function ShipmentCard({ t, shipment, open, printable, onToggle, onPrint }: ShipmentCardProps) {
    const who = personOf(shipment);
    const tn = shipment.tracking_number;
    const reference = shipment.order_ref || shipment.external_ref;
    return (
        <div className={`sh-card${open ? " open" : ""}`}>
            <div className="sh-row">
                <button type="button" className="sh-toggle" aria-expanded={open} onClick={() => onToggle(tn)}>
                    <span className="sh-ids">
                        <span className="sh-ref">{tn}</span>
                        {reference && <small className="sh-order" title={shipment.order_ref ? "order_ref" : "external_ref"}>{reference}</small>}
                    </span>
                    <span className="sh-who"><strong>{who.name ?? "—"}</strong><small>{who.address_text ?? ""}</small></span>
                    <span className={`sh-status ${shipment.status}`}>{t.shStatus[shipment.status] ?? shipment.status}</span>
                    <span className="sh-date">{formatDate(t, shipment.updated_at)}</span>
                    <span className="sh-chev">{SH_ICON.chevDown}</span>
                </button>
                <button type="button" className={`sh-print${printable ? "" : " rt-gap"}`} disabled={!printable}
                    title={printable ? t.shPrintTip : t.shDemoPrint} aria-label={t.shPrint} onClick={() => onPrint(tn)}>{SH_ICON.printer}</button>
            </div>
            {open && <ShipmentDetail t={t} shipment={shipment} />}
        </div>
    );
}
