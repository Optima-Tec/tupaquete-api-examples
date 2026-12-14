// What the API answered on a 201: the tracking number, big; its status (registered, waiting
// for a route); the directory record the person was filed under, by name; any PIN warning, in words
// (by its `reason`); then "Rastrear este envío", «Imprimir recibo» (where the server forwards the
// label) and "Crear otro envío".

import { SH_ICON } from "../shipments/icons";
import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";
import type { CreatedShipment } from "./types";

interface CreatedCardProps {
    t: NewShipmentStrings;
    shipment: CreatedShipment;
    /** The person's name from the wizard — the 201 carries only the record's id, which says nothing to a person. */
    personName: string;
    onTrack: (trackingNumber: string) => void;
    /** «Imprimir recibo»: its words and the receipt popup — null where the server does not forward the label. */
    print: { label: string; onPrint: (trackingNumber: string) => void } | null;
    onAnother: () => void;
}

export function CreatedCard({ t, shipment, personName, onTrack, print, onAnother }: CreatedCardProps) {
    const person = shipment.recipient ?? shipment.sender ?? {};
    return (
        <div className="nw-success" role="status">
            <h3>{NW_ICON.check}{t.nwCreatedTitle}</h3>
            <div className="tn">{shipment.tracking_number}</div>
            <p>{t.nwCreatedStatus}</p>
            {person.customer_id && personName && <p>{t.nwCreatedFiled(personName)}</p>}
            {(shipment.warnings ?? []).map((warning) => (
                <p key={warning.reason} className="warn">⚠ {t.nwWarnPin[warning.reason] ?? warning.detail}</p>
            ))}
            <div className="actions">
                <button type="button" className="nw-btn primary" onClick={() => onTrack(shipment.tracking_number)}>{t.nwTrackIt}</button>
                {print && (
                    <button type="button" className="nw-btn ghost" onClick={() => print.onPrint(shipment.tracking_number)}>{SH_ICON.printer}{print.label}</button>
                )}
                <button type="button" className="nw-btn ghost" onClick={onAnother}>{t.nwCreateAnother}</button>
            </div>
        </div>
    );
}
