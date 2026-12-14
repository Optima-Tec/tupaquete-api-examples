"use client";

// A screen's toolbar, right under its hint line: "{ } Respuesta del API" and — when the screen
// has one — "ℹ️ Qué trae el API", which opens its legend. The technical detail lives behind
// these buttons, so the screens themselves look like the admin panel's.

import { type ReactNode, useCallback, useState } from "react";
import type { Lang } from "../directory/types";
import { ApiLogButton } from "./ApiLogButton";
import { ApiModal } from "./ApiModal";
import type { ApiScreen } from "./store";
import { API_LOG } from "./strings";

interface ApiToolsProps {
    lang: Lang;
    screen: ApiScreen;
    isDemo: boolean;
    /** What the API returns — the screen's legend, shown in a popup. */
    legend?: ReactNode;
}

export function ApiTools({ lang, screen, isDemo, legend }: ApiToolsProps) {
    const t = API_LOG[lang];
    const [legendOpen, setLegendOpen] = useState(false);
    const close = useCallback(() => setLegendOpen(false), []);
    return (
        <div className="api-tools">
            <ApiLogButton t={t} screen={screen} isDemo={isDemo} />
            {legend && (
                <button type="button" className="api-btn" onClick={() => setLegendOpen(true)}>ℹ️ {t.apiLegendBtn}</button>
            )}
            {legendOpen && (
                <ApiModal title={t.apiLegendTitle} closeLabel={t.close} onClose={close}>
                    <div className="legend-modal"><div className="legend">{legend}</div></div>
                </ApiModal>
            )}
        </div>
    );
}
