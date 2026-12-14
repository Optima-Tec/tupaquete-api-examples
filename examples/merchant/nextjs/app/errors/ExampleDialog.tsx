"use client";

// "Ver respuesta": a case's documented real answer — method, path and status, the headers
// when the case has them, and the JSON with its "Copiar" button.

import { statusColor } from "../api-log/format";
import { ApiModal } from "../api-log/ApiModal";
import { ApiPart } from "../api-log/ApiPart";
import { API_LOG } from "../api-log/strings";
import type { Lang } from "../directory/types";
import { ERRORS } from "./strings";
import type { ErrorCase } from "./types";

interface ExampleDialogProps {
    lang: Lang;
    errorCase: ErrorCase;
    onClose: () => void;
}

export function ExampleDialog({ lang, errorCase, onClose }: ExampleDialogProps) {
    const t = ERRORS[lang];
    const apiT = API_LOG[lang];
    const [method, ...rest] = errorCase.path.split(" ");
    const json = JSON.stringify(errorCase.example, null, 2);
    return (
        <ApiModal title={errorCase.text[lang][0]} closeLabel={apiT.close} onClose={onClose}>
            <p className="api-intro">{t.errExampleNote}</p>
            <div className="api-entry">
                <div className="api-entry-head">
                    <span className="method">{method}</span><code>{rest.join(" ")}</code><span className="grow" />
                    <span className="status-badge" style={{ background: statusColor(errorCase.status) }}>{errorCase.status}</span>
                </div>
                {errorCase.headers && (
                    <div className="part"><div className="part-title">{t.errHeaders}</div><pre>{errorCase.headers.join("\n")}</pre></div>
                )}
                <ApiPart t={apiT} title={apiT.apiResponse} json={json} />
            </div>
        </ApiModal>
    );
}
