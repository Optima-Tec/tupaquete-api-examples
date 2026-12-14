// "What the API returns" — where what the routes screen shows comes from. It
// opens from the screen's "Qué trae el API" button (ApiTools), which draws the frame around it.

import type { RouteStrings } from "./strings";

export function Legend({ t }: { t: RouteStrings }) {
    return (
        <>
            <h3 className="sec">{t.rtLegendTitle}</h3>
            <p className="api-lead">{t.rtLegendLead}</p>
            <div className="legend-keys">
                <span><i className="ok" />{t.rtLegendOk}</span>
                <span><i className="calc" />{t.rtLegendCalc}</span>
                <span><i className="off" />{t.rtLegendOff}</span>
            </div>
            <ul>
                {t.rtLegendItems.map(([kind, text]) => (
                    <li key={text}><i className={kind} /><span>{text}</span></li>
                ))}
            </ul>
        </>
    );
}
