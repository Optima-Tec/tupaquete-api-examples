// The red banner when «Aprobar ruta» stops: the API's refusal as the admin words it — status ·
// code, the message (or, for a code it does not know, the API's detail too), each field, the
// request_id, and «Volver a cargar las paradas» when a stop was taken — or the final stop missing.

import { problemCode } from "./builder-logic";
import { RB_ICON } from "./builder-icons";
import type { BuilderProblem as Problem } from "./builder-state";
import type { BuilderView } from "./builder-view";

interface RefusalBody {
    type?: unknown;
    code?: unknown;
    detail?: string;
    request_id?: string;
    errors?: { field?: string; message: string }[];
}

function FieldErrors({ errors }: { errors: RefusalBody["errors"] }) {
    if (!Array.isArray(errors) || !errors.length) return null;
    return (
        <ul>
            {errors.map((error, index) => (
                <li key={index}>{error.field && <><code>{error.field}</code>: </>}{error.message}</li>
            ))}
        </ul>
    );
}

interface BuilderProblemProps {
    view: BuilderView;
    problem: Problem;
    onReload: () => void;
}

export function BuilderProblem({ view, problem, onReload }: BuilderProblemProps) {
    const { t, b } = view;
    if (problem.kind === "finalRequired") {
        return <div className="nw-banner" role="alert">{RB_ICON.alert}<div>{b.rbFinalRequired}</div></div>;
    }
    const body: RefusalBody = problem.payload && typeof problem.payload === "object" ? problem.payload as RefusalBody : {};
    const code = problemCode(body);
    const known: string | undefined = b.rbErrors[code];
    const failed = problem.kind === "preview" ? b.rbPreviewFailed : b.rbCreateFailed;
    const message = problem.status === 0 ? t.rtOffline : known || failed;
    const taken = code === "stops_taken" || code === "stops_unavailable";
    return (
        <div className="nw-banner" role="alert">
            {RB_ICON.alert}
            <div>
                {problem.status > 0 && <><span className="code">{problem.status}{code ? ` · ${code}` : ""}</span> </>}
                {message}
                {taken && <> <a onClick={onReload}>{b.rbReload} →</a></>}
                {!known && body.detail && <div>{body.detail}</div>}
                <FieldErrors errors={body.errors} />
                {body.request_id && <div className="rid">request_id: {body.request_id}</div>}
            </div>
        </div>
    );
}
