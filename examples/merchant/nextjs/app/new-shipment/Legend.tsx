// "What the API returns" — where what the wizard shows comes from. It opens
// from the screen's "Qué trae el API" button (ApiTools), which draws the frame around it.

import type { NewShipmentStrings } from "./strings";

export function Legend({ t }: { t: NewShipmentStrings }) {
    return (
        <>
            <h3 className="sec">{t.nwLegendTitle}</h3>
            <p className="api-lead">{t.nwLegendLead}</p>
            <div className="legend-keys">
                <span><i className="ok" />{t.nwLegendOk}</span>
                <span><i className="calc" />{t.nwLegendCalc}</span>
                <span><i className="off" />{t.nwLegendOff}</span>
            </div>
            <ul>
                {t.nwLegendItems.map(([kind, text]) => (
                    <li key={text}><i className={kind} /><span>{text}</span></li>
                ))}
            </ul>
        </>
    );
}
