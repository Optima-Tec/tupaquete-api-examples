// What every part of «Aprobar ruta» reads besides the builder itself: its texts, the routes
// screen's shared ones (stop types, «Optimizar», «Quitar de la ruta», the gap tooltip), and
// whether the sample data is on screen.

import type { BuilderStrings } from "./builder-strings";
import type { RouteStrings } from "./strings";

export interface BuilderView {
    t: RouteStrings;
    b: BuilderStrings;
    isDemo: boolean;
}
