// The red banner when «Cambiar conductor» is refused: status · code, the message as the admin
// would word it (or the API's detail for a code it does not know), and the request_id.

import { RB_ICON } from "./builder-icons";
import type { PostResult } from "./api";
import type { DriverChangeStrings } from "./driver-change-strings";
import type { RouteStrings } from "./strings";

interface RefusalBody {
    type?: unknown;
    detail?: string;
    request_id?: string;
}

export function DriverChangeProblem({ t, rd, problem }: { t: RouteStrings; rd: DriverChangeStrings; problem: PostResult | null }) {
    if (!problem) return null;
    const body: RefusalBody = problem.payload && typeof problem.payload === "object" ? problem.payload as RefusalBody : {};
    const code = typeof body.type === "string" ? body.type.split("/").pop() ?? "" : "";
    const message = problem.status === 0 ? t.rtOffline : rd.rdErrors[code] || body.detail || rd.rdFailed;
    return (
        <div className="nw-banner" role="alert">
            {RB_ICON.alert}
            <div>
                {problem.status > 0 && <><span className="code">{problem.status}{code ? ` · ${code}` : ""}</span> </>}
                {message}
                {body.request_id && <div className="rid">request_id: {body.request_id}</div>}
            </div>
        </div>
    );
}
