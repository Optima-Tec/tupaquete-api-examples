// The green notice once POST /v1/routes answered 201: how many stops, for whom, and a link that
// opens the new route in the table below — then what the API corrected, from its `warnings`.

import type { CreatedRoute } from "./builder-state";
import type { BuilderStrings } from "./builder-strings";
import { RT_ICON } from "./icons";
import { RouteWarnings } from "./RouteWarnings";

export function BuilderCreated({ b, created, onOpen }: { b: BuilderStrings; created: CreatedRoute; onOpen: (id: string) => void }) {
    return (
        <>
            <div className="rb-done" role="status">
                {RT_ICON.checkCircle}<span>{b.rbCreated(created.count, created.driver)}</span>
                <button type="button" className="link-btn" onClick={() => onOpen(created.id)}>{b.rbSeeRoute} →</button>
            </div>
            <RouteWarnings b={b} warnings={created.warnings} />
        </>
    );
}
