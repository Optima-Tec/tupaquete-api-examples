// What every part of the routes screen reads besides its own data: the texts, whether the
// sample data is on screen, each driver's vehicle, and the jump to the tracking view.

import type { RouteStrings } from "./strings";

export interface RouteView {
    t: RouteStrings;
    isDemo: boolean;
    /** The driver's travel mode from GET /v1/drivers — null while unknown. */
    vehicleOf: (driverId: string | null | undefined) => string | null;
    /** Open the tracking view on this tracking number. */
    onTrack: (trackingNumber: string) => void;
}
