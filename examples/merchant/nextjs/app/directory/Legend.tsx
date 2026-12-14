// "What the API returns" — where what the directory shows comes from. It opens
// from the screen's "Qué trae el API" button (ApiTools), which draws the frame around it.

import type { DirectoryStrings } from "./strings";
import type { Actor } from "./types";

export function Legend({ t, actor }: { t: DirectoryStrings; actor: Actor }) {
    const items = t.legendItems.filter(([, , onlyFor]) => !onlyFor || onlyFor === actor);
    return (
        <>
            <h3 className="sec">{t.legendTitle}</h3>
            <p className="api-lead">{t.legendLead}</p>
            <div className="legend-keys">
                <span><i className="ok" />{t.legendOk}</span>
                <span><i className="calc" />{t.legendCalc}</span>
            </div>
            <ul>
                {items.map(([kind, text]) => (
                    <li key={text}><i className={kind} /><span>{text}</span></li>
                ))}
            </ul>
        </>
    );
}
