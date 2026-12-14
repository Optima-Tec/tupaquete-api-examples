// The optimizer's answer under the route: its order's distance and driving time.

import { formatDistance, formatDuration } from "./builder-logic";
import type { Drive } from "./builder-state";
import type { BuilderView } from "./builder-view";
import { RT_ICON } from "./icons";

export function DriveNote({ view, drive }: { view: BuilderView; drive: Drive }) {
    const { t, b } = view;
    return (
        <p className="rb-note drive">
            {RT_ICON.sparkles}
            <span>{b.rbDrive(formatDistance(drive.distance_m, t.locale), formatDuration(drive.duration_s))}</span>
        </p>
    );
}
