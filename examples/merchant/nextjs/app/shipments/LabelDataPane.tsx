"use client";

// «Arma tu propia etiqueta»: what the JSON label brings to lay out your own — the QR (its SVG,
// drawn here as an image, and its content, to send to a thermal printer's own QR command), the
// courier, the support phone and the person — then the whole answer.

import { CopyButton } from "../api-log/ApiPart";
import type { ApiLogStrings } from "../api-log/strings";
import { personOf, svgDataUri } from "./format";
import { LabelProblem } from "./LabelProblem";
import type { ShipmentsStrings } from "./strings";
import type { ShipmentLabel } from "./types";
import type { Loaded } from "./useLabel";

interface LabelDataPaneProps {
    t: ShipmentsStrings;
    api: ApiLogStrings;
    hidden: boolean;
    label: Loaded<{ data: ShipmentLabel }>;
}

function OwnLabel({ t, api, answer }: { t: ShipmentsStrings; api: ApiLogStrings; answer: { data: ShipmentLabel } }) {
    const label = answer.data;
    const who = personOf(label.shipment);
    const json = JSON.stringify(answer, null, 2);
    return (
        <>
            <div className="sh-own">
                <img className="sh-qr" alt="QR" src={svgDataUri(label.qr.svg)} />
                <dl>
                    <dt>{t.shQrContent}</dt><dd><code>{label.qr.content}</code> <CopyButton t={api} text={label.qr.content} /></dd>
                    <dt>{t.shCourier}</dt><dd>{label.courier_name}</dd>
                    <dt>{t.shSupport}</dt><dd>{label.support_phone ?? "—"}</dd>
                    <dt>{who.name && label.shipment.type === "pickup" ? t.shSender : t.shRecipient}</dt>
                    <dd>{who.name ?? "—"} · {who.phone ?? ""}<br />{who.address_text ?? ""}</dd>
                </dl>
            </div>
            <div className="part"><div className="part-title">{t.shTheJson} <CopyButton t={api} text={json} /></div><pre>{json}</pre></div>
        </>
    );
}

export function LabelDataPane({ t, api, hidden, label }: LabelDataPaneProps) {
    let body = <div className="spinner" role="status" />;
    if (label.failure) body = <LabelProblem t={t} failure={label.failure} />;
    else if (label.value) body = <OwnLabel t={t} api={api} answer={label.value} />;
    return (
        <div hidden={hidden}>
            <p className="api-lead">{t.shDataLead}</p>
            <div id="sh-label-data">{body}</div>
        </div>
    );
}
