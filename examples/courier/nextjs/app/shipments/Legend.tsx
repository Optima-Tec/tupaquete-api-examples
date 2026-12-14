// "What the API returns" — where what the shipments screen shows comes from. It
// opens from the screen's "Qué trae el API" button (ApiTools), which draws the frame around it.

import type { ShipmentsStrings } from "./strings";

export function Legend({ t }: { t: ShipmentsStrings }) {
    return (
        <>
            <h3 className="sec">{t.shLegendTitle}</h3>
            <div className="legend-keys">
                <span><i className="ok" />{t.shLegendOk}</span>
                <span><i className="calc" />{t.shLegendCalc}</span>
                <span><i className="off" />{t.shLegendOff}</span>
            </div>
            <ul>
                {t.shLegendItems.map(([kind, text]) => (
                    <li key={text}><i className={kind} /><span>{text}</span></li>
                ))}
            </ul>
        </>
    );
}
