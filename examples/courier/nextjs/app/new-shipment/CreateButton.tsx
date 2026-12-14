// "Crear Envío": live on a server that forwards POST /v1/shipments (shipments:create in
// /api/status) — "Creando…" while it goes; disabled everywhere else and with
// the sample data on screen.

import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";

interface CreateButtonProps {
    t: NewShipmentStrings;
    /** Why it cannot be pressed (sample data, or a server that does not forward the POST); null when it can. */
    gap: string | null;
    ready: boolean;
    submitting: boolean;
    onCreate: () => void;
}

export function CreateButton({ t, gap, ready, submitting, onCreate }: CreateButtonProps) {
    if (gap) {
        return <button type="button" className="nw-btn create rt-gap" disabled title={gap}>{NW_ICON.package}{t.nwCreate}</button>;
    }
    return (
        <button type="button" className="nw-btn create" disabled={!ready || submitting} onClick={onCreate}>
            {NW_ICON.package}{submitting ? t.nwCreating : t.nwCreate}
        </button>
    );
}
