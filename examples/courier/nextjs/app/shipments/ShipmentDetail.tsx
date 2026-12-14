// An open card: the notes, then the person, the references, the service, the package, the
// delivery window and the due date — each block only when the shipment has it — and the
// dates. The route and its driver do not come in GET /v1/shipments, and the card says so.

import type { ReactNode } from "react";
import { formatDate, packageLine, personOf } from "./format";
import type { ShipmentsStrings } from "./strings";
import type { Shipment } from "./types";

function Block({ title, children }: { title: string; children: ReactNode }) {
    if (!children) return null;
    return <div><h6>{title}</h6>{children}</div>;
}

function PersonBlock({ t, shipment }: { t: ShipmentsStrings; shipment: Shipment }) {
    const who = personOf(shipment);
    return (
        <Block title={shipment.type === "pickup" ? t.shSender : t.shRecipient}>
            <p><strong>{who.name ?? "—"}</strong> · {who.phone ?? ""}</p>
            <p>{who.address_text ?? ""}</p>
            {who.address_detail && <p className="soft">{who.address_detail}</p>}
        </Block>
    );
}

function RefsBlock({ t, shipment }: { t: ShipmentsStrings; shipment: Shipment }) {
    return (
        <Block title={t.shRefs}>
            <p><code>{shipment.tracking_number}</code></p>
            {shipment.order_ref && <p>order_ref · <code>{shipment.order_ref}</code></p>}
            {shipment.external_ref && <p>external_ref · <code>{shipment.external_ref}</code></p>}
        </Block>
    );
}

function ServiceBlock({ t, shipment }: { t: ShipmentsStrings; shipment: Shipment }) {
    const flags = [shipment.pin_required ? t.shPin : null, shipment.pod_required ? t.shPod : null].filter(Boolean).join(" · ");
    return (
        <Block title={t.shService}>
            <p>{t.shServiceType[shipment.service_type] ?? shipment.service_type} · {t.shPriority[shipment.priority] ?? shipment.priority}</p>
            {flags && <p className="soft">{flags}</p>}
        </Block>
    );
}

export function ShipmentDetail({ t, shipment }: { t: ShipmentsStrings; shipment: Shipment }) {
    const dims = packageLine(t, shipment);
    return (
        <div className="sh-detail">
            {shipment.notes && <div className="sh-notes"><strong>{t.shNotes}:</strong> {shipment.notes}</div>}
            <div className="sh-grid">
                <PersonBlock t={t} shipment={shipment} />
                <RefsBlock t={t} shipment={shipment} />
                <ServiceBlock t={t} shipment={shipment} />
                <Block title={t.shPackage}>{dims && <p>{dims}</p>}</Block>
                <Block title={t.shWindow}>
                    {shipment.window_start && <p>{formatDate(t, shipment.window_start)} – {formatDate(t, shipment.window_end)}</p>}
                </Block>
                <Block title={t.shSla}>{shipment.sla_due_at && <p>{formatDate(t, shipment.sla_due_at)}</p>}</Block>
            </div>
            <p className="soft">{t.shNoRoute}</p>
            <p className="sh-foot">{t.shCreated}: {formatDate(t, shipment.created_at)} · {t.shUpdated}: {formatDate(t, shipment.updated_at)}</p>
        </div>
    );
}
