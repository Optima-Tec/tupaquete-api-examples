"use client";

// «Cambiar conductor»'s popup — PUT /v1/routes/{id}/driver: the current driver, the new one
// among GET /v1/drivers's active ones (the current one marked and picked), the rule, the
// refusal, and «Guardar». The popup is API chrome (ApiModal); «Guardar» carries
// data-api-action, so the save still opens its own action and its notification (gestures.ts).

import { type FormEvent, useState } from "react";
import { ApiModal } from "../api-log/ApiModal";
import { API_LOG } from "../api-log/strings";
import type { Lang } from "../directory/types";
import type { DriverChangeStrings } from "./driver-change-strings";
import { DriverChangeProblem } from "./DriverChangeProblem";
import type { RouteStrings } from "./strings";
import type { Driver, RouteDetail } from "./types";
import type { DriverChangeModel } from "./useDriverChange";

interface ChangeDriverDialogProps {
    lang: Lang;
    t: RouteStrings;
    rd: DriverChangeStrings;
    route: RouteDetail;
    drivers: Driver[];
    model: DriverChangeModel;
}

export function ChangeDriverDialog({ lang, t, rd, route, drivers, model }: ChangeDriverDialogProps) {
    const current = route.driver?.id ?? "";
    const [driverId, setDriverId] = useState(current);
    const options = drivers.filter((driver) => driver.active);
    const picked = options.some((driver) => driver.id === driverId) ? driverId : options[0]?.id ?? "";

    function submit(event: FormEvent) {
        event.preventDefault();
        if (picked && !model.saving) model.save(picked);
    }

    return (
        <ApiModal title={rd.rdTitle} closeLabel={API_LOG[lang].close} onClose={model.close} wide={false}>
            <form className="rd-form" onSubmit={submit}>
                <p className="rd-current">{rd.rdCurrent}: <strong>{route.driver ? route.driver.name : t.rtNoDriver}</strong></p>
                <div>
                    <label htmlFor="rd-driver">{rd.rdNew}</label>
                    <select className="rt-filter" id="rd-driver" name="driver" value={picked} onChange={(event) => setDriverId(event.target.value)}>
                        {options.map((driver) => (
                            <option key={driver.id} value={driver.id}>{driver.name}{driver.id === current ? ` ${rd.rdSame}` : ""}</option>
                        ))}
                    </select>
                </div>
                <p className="rd-note">{rd.rdNote}</p>
                <DriverChangeProblem t={t} rd={rd} problem={model.problem} />
                <div className="rd-actions">
                    <button type="button" className="btn-sm" onClick={model.close}>{rd.rdCancel}</button>
                    <button type="submit" className="nw-btn primary" data-api-action="" disabled={model.saving}>
                        {model.saving ? rd.rdSaving : rd.rdSave}
                    </button>
                </div>
            </form>
        </ApiModal>
    );
}
