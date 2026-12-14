// The sky-blue box «Aprobar ruta» shows instead of the two columns: no driver chosen yet, or no
// stop to route at all.

import { RB_ICON } from "./builder-icons";

export function BuilderEmpty({ title, hint }: { title: string; hint: string }) {
    return <div className="rb-empty">{RB_ICON.route}<strong>{title}</strong><span>{hint}</span></div>;
}
