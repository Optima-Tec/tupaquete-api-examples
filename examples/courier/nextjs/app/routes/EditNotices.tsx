// What the last save said, above the end card: «Guardado» in green, the API's warnings in amber (as
// the admin words them), a route read again after 502 route_edited_unread, a save that wrote only one
// of its two parts, and a refusal in red.

import { RB_ICON } from "./builder-icons";
import { ED_ICON } from "./edit-icons";
import type { EditStrings } from "./edit-strings";
import { RT_ICON } from "./icons";
import type { RouteStrings } from "./strings";
import type { EndMode, RouteWarning } from "./types";
import type { EditModel, EditProblem } from "./useRouteEdit";

interface RefusalBody {
    type?: unknown;
    detail?: string;
    request_id?: string;
    errors?: { field?: string; message: string }[];
}

function modeName(t: { rbRoundTrip: string; rbEndAtStop: string; rbOpenPath: string }, mode: EndMode | undefined): string {
    const names: Record<EndMode, string> = { round_trip: t.rbRoundTrip, end_at_stop: t.rbEndAtStop, open_path: t.rbOpenPath };
    return mode ? names[mode] ?? mode : "";
}

/** A warning as the admin words it; one this screen does not know shows the API's own detail. */
function warningText(e: EditStrings, modes: Parameters<typeof modeName>[0], w: RouteWarning): string {
    if (w.code === "route_completed") return e.edWarnCompleted;
    if (w.code === "return_stop_kept") return (w.reason === "removal_failed" ? e.edWarnKeptFailed : e.edWarnKept)(modeName(modes, w.end_mode));
    if (w.code !== "end_mode_forced") return w.detail;
    const names = w.pickupNames ?? [];
    const previous = modeName(modes, w.previous_end_mode);
    return names.length ? e.edWarnForcedAt(names[0], names.length - 1, previous) : e.edWarnForced(previous);
}

/** The admin's message for a refusal it also knows; this screen's own for the API-only ones. */
function errorText(e: EditStrings, t: RouteStrings, code: string, body: RefusalBody, sent: string[], nameOf: (id: string) => string): string {
    if (code === "stops_unavailable") {
        const names = (body.errors ?? []).map((error) => /^stops\[(\d+)\]$/.exec(error.field ?? "")).filter((match): match is RegExpExecArray => Boolean(match))
            .map((match) => nameOf(sent[Number(match[1])] ?? "")).filter(Boolean);
        return e.edErrors.stops_unavailable(names[0] ?? "—", Math.max(0, names.length - 1));
    }
    if (code === "not_found") return t.rtNotFound;
    const known = (e.edErrors as Record<string, unknown>)[code];
    return typeof known === "string" ? known : "";
}

function ProblemBanner({ e, t, problem, nameOf }: { e: EditStrings; t: RouteStrings; problem: EditProblem; nameOf: (id: string) => string }) {
    if ("local" in problem) return <div className="nw-banner" role="alert">{RB_ICON.alert}<div>{problem.local}</div></div>;
    const body: RefusalBody = problem.payload && typeof problem.payload === "object" ? problem.payload as RefusalBody : {};
    const code = typeof body.type === "string" ? body.type.split("/").pop() ?? "" : "";
    const known = problem.status === 0 ? t.rtOffline : errorText(e, t, code, body, problem.sent, nameOf);
    return (
        <div className="nw-banner" role="alert">
            {RB_ICON.alert}
            <div>
                {problem.status > 0 && <><span className="code">{problem.status}{code ? ` · ${code}` : ""}</span> </>}
                {known || body.detail || e.edFailed}
                {body.request_id && <div className="rid">request_id: {body.request_id}</div>}
            </div>
        </div>
    );
}

interface EditNoticesProps {
    e: EditStrings;
    t: RouteStrings;
    modes: Parameters<typeof modeName>[0];
    edit: EditModel;
}

export function EditNotices({ e, t, modes, edit }: EditNoticesProps) {
    const nameOf = (id: string) => edit.stops.find((stop) => stop.id === id)?.address_text ?? edit.added.get(id)?.address_text ?? "";
    if (!edit.done && !edit.warnings.length && !edit.partial && !edit.reread && !edit.problem) return null;
    return (
        <div className="ed-notices">
            {edit.done && <div className="rb-done" role="status">{RT_ICON.checkCircle}<span>{edit.done}</span></div>}
            {edit.warnings.map((w, index) => (
                <div key={`${w.code}-${index}`} className="rb-warning" role="status"><span className="code">{w.code}</span><span>{warningText(e, modes, w)}</span></div>
            ))}
            {edit.reread && <div className="rb-warning" role="status">{ED_ICON.alert}<span>{edit.reread}</span></div>}
            {edit.partial && <div className="rb-warning" role="status">{ED_ICON.alert}<span>{edit.partial}</span></div>}
            {edit.problem && <ProblemBanner e={e} t={t} problem={edit.problem} nameOf={nameOf} />}
        </div>
    );
}
