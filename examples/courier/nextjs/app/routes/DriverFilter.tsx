// The driver filter of the routes card: every driver from GET /v1/drivers, the inactive ones
// marked. A new choice starts both lists over — a cursor only works under its own filters.

import type { RouteStrings } from "./strings";
import type { Driver } from "./types";

interface DriverFilterProps {
    t: RouteStrings;
    drivers: Driver[];
    value: string;
    onChange: (driverId: string) => void;
}

export function DriverFilter({ t, drivers, value, onChange }: DriverFilterProps) {
    if (!drivers.length) return null;
    return (
        <select className="rt-filter" aria-label={t.rtAllDrivers} value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="">{t.rtAllDrivers}</option>
            {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>
                    {driver.name}{driver.active ? "" : ` (${t.rtInactiveDriver})`}
                </option>
            ))}
        </select>
    );
}
