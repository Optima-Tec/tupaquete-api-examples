// The receipt could not be read: the admin's red banner with the status and the code (the last
// part of the problem's `type`), the detail and the request_id.

import { SH_ICON } from "./icons";
import type { ShipmentsStrings } from "./strings";
import type { FetchFailure } from "./types";

export function LabelProblem({ t, failure }: { t: ShipmentsStrings; failure: FetchFailure }) {
    const problem = failure.problem ?? {};
    const type = (problem as { type?: unknown }).type;
    const code = typeof type === "string" ? type.split("/").pop() ?? "" : "";
    return (
        <div className="nw-banner" role="alert">
            {SH_ICON.alert}
            <div>
                {failure.status > 0 && <><span className="code">{failure.status}{code ? ` · ${code}` : ""}</span> </>}
                {problem.detail || t.shLabelFailed}
                {problem.request_id && <div className="rid">request_id: {problem.request_id}</div>}
            </div>
        </div>
    );
}
