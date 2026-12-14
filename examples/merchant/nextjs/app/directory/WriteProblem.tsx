// What a write refused, in the developer's terms — shared by every write form of the
// directory. `specific` answers the cases only that endpoint has (the create's 409, the
// address's 404); everything else reads the same on every form.

import type { ReactNode } from "react";
import type { DirectoryStrings } from "./strings";
import type { Problem, WriteRefusal } from "./types";

interface WriteProblemProps {
    refusal: WriteRefusal | null;
    t: DirectoryStrings;
    /** The fallback when the problem carries no detail. */
    failed: string;
    specific?: (status: number, problem: Problem) => ReactNode | null;
}

export function WriteProblem({ refusal, t, failed, specific }: WriteProblemProps) {
    if (!refusal) return null;
    const problem = refusal.problem ?? {};
    const own = specific?.(refusal.status, problem) ?? null;
    let body: ReactNode;
    if (own !== null) body = own;
    else if (refusal.status === 0) body = <p>{t.offline}</p>;
    else if (refusal.status === 422 && Array.isArray(problem.errors)) {
        body = (
            <>
                <p>{t.createInvalid}</p>
                <ul>
                    {problem.errors.map((error, index) => (
                        <li key={index}>{error.field ? <><code>{error.field}</code>: </> : null}{error.message}</li>
                    ))}
                </ul>
            </>
        );
    } else if (refusal.status === 403) body = <p>{t.createForbidden}</p>;
    else if (refusal.status === 401) body = <p>{t.unauthorized} {problem.detail}</p>;
    else body = <p>{problem.detail || failed}</p>;

    return (
        <div className="create-error" role="alert">
            {body}
            {problem.request_id && <div className="rid">request_id: {problem.request_id}</div>}
        </div>
    );
}
