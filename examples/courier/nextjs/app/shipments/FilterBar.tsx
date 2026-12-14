// The filters under the search box: the eight status chips (several at once) and the date
// segment.

import { RANGES, STATUSES } from "./query";
import type { ShipmentsStrings } from "./strings";
import type { DateRange, ShipmentStatus } from "./types";

interface FilterBarProps {
    t: ShipmentsStrings;
    statuses: ReadonlySet<ShipmentStatus>;
    range: DateRange;
    onStatus: (status: ShipmentStatus) => void;
    onRange: (range: DateRange) => void;
}

export function FilterBar({ t, statuses, range, onStatus, onRange }: FilterBarProps) {
    return (
        <div className="sh-filters">
            <div className="sh-chips">
                {STATUSES.map((status) => (
                    <button key={status} type="button" className={`sh-chip ${status}${statuses.has(status) ? " on" : ""}`}
                        aria-pressed={statuses.has(status)} onClick={() => onStatus(status)}>{t.shStatus[status]}</button>
                ))}
            </div>
            <div className="sh-seg">
                {RANGES.map((value) => (
                    <button key={value} type="button" className={range === value ? "on" : ""} onClick={() => onRange(value)}>{t.shRange[value]}</button>
                ))}
            </div>
        </div>
    );
}
