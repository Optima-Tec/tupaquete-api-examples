"use client";

// "{ } Ver el JSON que se enviaría", beside "Crear Envío" on the last step: the exact body
// POST /v1/shipments takes with what the wizard holds, in a popup with "Copiar".

import { useCallback, useState } from "react";
import { ApiModal } from "../api-log/ApiModal";
import { ApiPart } from "../api-log/ApiPart";
import type { ApiLogStrings } from "../api-log/strings";

export function ShipmentBodyButton({ t, body }: { t: ApiLogStrings; body: Record<string, unknown> }) {
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);
    return (
        <>
            <button type="button" className="api-btn" onClick={() => setOpen(true)}><code>{"{ }"}</code>{t.apiBodyBtn}</button>
            {open && (
                <ApiModal title={t.apiBodyTitle} closeLabel={t.close} onClose={close}>
                    <p className="api-intro">{t.apiBodyIntro}</p>
                    <div className="api-entry">
                        <div className="api-entry-head"><span className="method">POST</span><code>/v1/shipments</code></div>
                        <ApiPart t={t} title={t.apiRequest} json={JSON.stringify(body, null, 2)} />
                    </div>
                </ApiModal>
            )}
        </>
    );
}
