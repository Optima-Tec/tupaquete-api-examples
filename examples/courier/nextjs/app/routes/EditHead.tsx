// «Descartar» and «Guardar cambios» in the timeline's header, as the admin shows them: only while the
// route on screen differs from the route as read. With sample data the save is drawn as a gap.

import { ED_ICON } from "./edit-icons";
import type { EditStrings } from "./edit-strings";
import type { EditModel } from "./useRouteEdit";

export function EditHead({ e, edit }: { e: EditStrings; edit: EditModel }) {
    if (!edit.editable || !edit.dirty) return null;
    return (
        <span className="ed-head">
            <button type="button" className="rt-btn ghost sm ed-discard" disabled={edit.saving} onClick={edit.discard}>{ED_ICON.undo}{e.edDiscard}</button>
            <button type="button" className={`rt-btn save sm${edit.isDemo ? " rt-gap" : ""}`} disabled={edit.saving || edit.isDemo}
                title={edit.isDemo ? e.edDemo : undefined} onClick={edit.save}>
                {edit.saving ? <><span className="rb-spin" />{e.edSaving}</> : <>{ED_ICON.save}{e.edSave}</>}
            </button>
        </span>
    );
}
