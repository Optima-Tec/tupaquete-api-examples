// Back and Continue — and on the last step the button that shows the body it sends, beside
// "Crear Envío" (CreateButton: live where the server forwards POST /v1/shipments, a gap
// elsewhere).

import type { ReactNode } from "react";
import { NW_ICON } from "./icons";
import type { NewShipmentStrings } from "./strings";

interface WizardNavProps {
    t: NewShipmentStrings;
    step: number;
    ready: boolean;
    onBack: () => void;
    onNext: () => void;
    /** Drawn on the last step instead of "Continuar": the body preview and "Crear Envío". */
    last: ReactNode;
}

export function WizardNav({ t, step, ready, onBack, onNext, last }: WizardNavProps) {
    return (
        <div className="nw-nav">
            {step > 1
                ? <button type="button" className="nw-btn ghost" onClick={onBack}>{NW_ICON.left}{t.nwBack}</button>
                : <span className="spacer" />}
            {step === 3
                ? <span style={{ display: "inline-flex", gap: ".5rem", alignItems: "center" }}>{last}</span>
                : <button type="button" className="nw-btn primary" disabled={!ready} onClick={onNext}>{t.nwContinue}{NW_ICON.right}</button>}
        </div>
    );
}
