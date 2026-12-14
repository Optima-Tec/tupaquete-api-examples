// What the API corrected instead of refusing, as `warnings` says it — under the optimizer's drive
// (the preview's 200) and under the green «Ruta creada» (the create's 201): the code, the plain
// words, and the end that was asked for.

import type { BuilderStrings } from "./builder-strings";
import type { EndMode, RouteWarning } from "./types";

/** The words for a warning: end_mode_forced in the screen's language, any other code as the API's detail. */
function warningText(b: BuilderStrings, warning: RouteWarning): string {
    if (warning.code !== "end_mode_forced") return warning.detail;
    const names: Record<EndMode, string> = { round_trip: b.rbRoundTrip, end_at_stop: b.rbEndAtStop, open_path: b.rbOpenPath };
    const asked = warning.previous_end_mode;
    return b.rbEndForced(asked ? names[asked] ?? asked : "");
}

export function RouteWarnings({ b, warnings }: { b: BuilderStrings; warnings: RouteWarning[] }) {
    if (!warnings.length) return null;
    return warnings.map((warning, index) => (
        <div key={`${warning.code}-${index}`} className="rb-warning" role="status">
            <span className="code">{warning.code}</span>
            <span>
                {warningText(b, warning)}
                {warning.pickupNames?.length ? <><br />{b.rbPickupStops(warning.pickupNames.join("; "))}</> : null}
            </span>
        </div>
    ));
}
