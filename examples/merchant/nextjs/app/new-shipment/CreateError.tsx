// The admin's red ErrorBanner, with what the API said when it refused the shipment: the
// status and the code (the last part of the problem's `type`), the detail — or, for a
// repeated order_ref, the shipment already created with a link to track it — each field
// error, and the request_id.

import type { NewShipmentStrings } from "./strings";
import type { CreateProblem, CreateResult } from "./types";

const ALERT_ICON = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
    </svg>
);

interface CreateErrorProps {
    t: NewShipmentStrings;
    result: CreateResult;
    onTrack: (trackingNumber: string) => void;
}

function FieldErrors({ problem }: { problem: CreateProblem }) {
    if (!Array.isArray(problem.errors) || !problem.errors.length) return null;
    return (
        <ul>
            {problem.errors.map((error, index) => (
                <li key={index}>{error.field && <><code>{error.field}</code>: </>}{error.message}</li>
            ))}
        </ul>
    );
}

export function CreateError({ t, result, onTrack }: CreateErrorProps) {
    const problem: CreateProblem = result.payload && typeof result.payload === "object" ? result.payload as CreateProblem : {};
    const code = typeof problem.type === "string" ? problem.type.split("/").pop() ?? "" : "";
    const orderRef = result.status === 409 && code === "order_ref_conflict";
    let message = problem.detail || t.nwErrorGeneric;
    if (result.status === 0) message = t.nwOffline;
    else if (orderRef) message = t.nwErrorOrderRef(problem.tracking_number);
    const trackingNumber = orderRef ? problem.tracking_number : undefined;
    return (
        <div className="nw-banner" role="alert">
            {ALERT_ICON}
            <div>
                {result.status > 0 && <><span className="code">{result.status}{code ? ` · ${code}` : ""}</span> </>}
                {message}
                {trackingNumber && <> <a onClick={() => onTrack(trackingNumber)}>{t.nwTrackIt} →</a></>}
                <FieldErrors problem={problem} />
                {problem.request_id && <div className="rid">request_id: {problem.request_id}</div>}
            </div>
        </div>
    );
}
