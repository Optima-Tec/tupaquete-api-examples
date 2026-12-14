"use client";

// The three questions a route under way asks before saving, with the admin's own words: «¿Ya van en el
// vehículo?» (a package at the branch joins), «¿Están en la sucursal?» (one believed in the vehicle
// leaves) and «Cerrar la ruta». The API names the packages by shipment ids no read of the API shows, so
// the list is the packages of the stops that change — and says how many the API asked about when it is
// not all of them. The confirming button carries data-api-action: its retry opens its own notification.

import { ApiModal } from "../api-log/ApiModal";
import { API_LOG } from "../api-log/strings";
import type { Lang } from "../directory/types";
import { type DrawnStop, openIds } from "./edit-logic";
import { ED_ICON } from "./edit-icons";
import type { EditStrings } from "./edit-strings";
import type { EditModel } from "./useRouteEdit";

function changedStops(edit: EditModel, loaded: boolean): DrawnStop[] {
    if (!edit.base) return [];
    const before = openIds(edit.base);
    const ids = loaded ? edit.buffer.open.filter((id) => !before.includes(id)) : before.filter((id) => !edit.buffer.open.includes(id));
    return ids.map((id) => edit.base?.stops.find((stop) => stop.id === id) ?? edit.added.get(id)).filter((stop): stop is DrawnStop => Boolean(stop));
}

function Packages({ e, edit, loaded, asked }: { e: EditStrings; edit: EditModel; loaded: boolean; asked: number }) {
    const packages = changedStops(edit, loaded).flatMap((stop) => stop.actions.map((action) => ({ stop, action })));
    return (
        <>
            <ul>
                {packages.map(({ stop, action }, index) => (
                    <li key={`${stop.id}-${index}`}>
                        <span className="ref">#{action.tracking_number ?? "—"}</span>
                        {(stop.contact_name || stop.contact_phone) && <span className="who">{[stop.contact_name, stop.contact_phone].filter(Boolean).join(" · ")}</span>}
                        <span className="where">{stop.address_text}</span>
                    </li>
                ))}
            </ul>
            {asked !== packages.length && <p className="count">{e.edAskCount(asked, packages.length)}</p>}
        </>
    );
}

export function EditAskDialog({ lang, e, edit }: { lang: Lang; e: EditStrings; edit: EditModel }) {
    const ask = edit.ask;
    if (!ask) return null;
    const loaded = ask.kind === "loaded";
    const title = { loaded: e.edLoadTitle, atBranch: e.edBranchTitle, close: e.edCloseTitle }[ask.kind];
    const message = ask.kind === "close"
        ? (ask.door === "end" ? e.edCloseMessageEnd : e.edCloseMessageStops)
        : (loaded ? e.edLoadMessage : e.edBranchMessage);
    const action = { loaded: e.edLoadAction, atBranch: e.edBranchAction, close: e.edCloseAction }[ask.kind];
    return (
        <ApiModal title={title} closeLabel={API_LOG[lang].close} onClose={edit.cancelAsk} wide={false}>
            <div className="ed-ask">
                <div className="head"><span className="ico">{ED_ICON.alert}</span><p>{message}</p></div>
                {ask.kind !== "close" && (
                    <>
                        <Packages e={e} edit={edit} loaded={loaded} asked={ask.ids.length} />
                        <p className="rb-warning">{ED_ICON.alert}<span>{loaded ? e.edLoadNote : e.edBranchNote}</span></p>
                    </>
                )}
                <div className="actions">
                    <button type="button" className="btn-sm" onClick={edit.cancelAsk}>{e.edCancel}</button>
                    <button type="button" className="nw-btn primary" data-api-action="" onClick={edit.confirm}>{action}</button>
                </div>
            </div>
        </ApiModal>
    );
}
