// The public contract of the routes endpoints, as the browser sees it through our own
// Route Handlers. Mirrors the live API reference (/v1/docs): copy these into your project.

export type RouteStatus = "assigned" | "active" | "completed" | "cancelled";

export interface RouteDriver {
    id: string;
    name: string;
}

/** One row of GET /v1/routes. */
export interface RouteSummary {
    id: string;
    status: RouteStatus;
    driver: RouteDriver | null;
    /** Stops closed (completed or failed) over the stops served — the return to the branch is not counted. */
    stops_done: number;
    stops_total: number;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
}

/** One page of GET /v1/routes. */
export interface RoutePage {
    data: RouteSummary[];
    meta: { count: number; has_more: boolean; next_cursor: string | null };
}

/** One shipment's action at a stop: deliver it, pick it up, or bring it back to the branch. */
export interface StopAction {
    type: "dropoff" | "pickup" | "return";
    tracking_number: string | null;
    merchant_id: string | null;
    status: string;
    completed_at: string | null;
    failure_reason: string | null;
}

export interface RouteStop {
    /** The stop's own id — the one available-stops listed and the edits take. */
    id: string;
    sequence: number;
    status: string;
    is_current: boolean;
    return_to_base: boolean;
    address_text: string;
    address_detail: string | null;
    lat: number;
    lng: number;
    window_start: string | null;
    window_end: string | null;
    pod_required: boolean;
    pin_required: boolean;
    customer_id: string | null;
    customer_address_id: string | null;
    actions: StopAction[];
}

export type Freshness = "live" | "idle" | "offline";

/** The driver's last point — only while the route is active. */
export interface DriverPosition {
    lat: number;
    lng: number;
    heading: number | null;
    speed_mps: number | null;
    accuracy_m: number | null;
    recorded_at: string;
    freshness: Freshness;
}

/** GET /v1/routes/{id}. */
export interface RouteDetail {
    id: string;
    status: RouteStatus;
    driver: RouteDriver | null;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
    paused_at: string | null;
    pause_reason: string | null;
    /** The lock both edits send back: a route changed since is refused 409 route_changed. */
    version: number;
    /** How the route ends, as stored. */
    end: { mode: EndMode; final_stop_id: string | null };
    position?: DriverPosition | null;
    stops: RouteStop[];
}

export type VehicleType = "DRIVE" | "TWO_WHEELER" | "BICYCLE" | "WALK";

/** One row of GET /v1/drivers. */
export interface Driver {
    id: string;
    name: string;
    branch_id: string | null;
    vehicle_type: VehicleType | string;
    active: boolean;
}

/** One package waiting at an available stop: every one goes on the route with the stop. */
export interface AvailableStopAction {
    type: "dropoff" | "pickup";
    tracking_number: string | null;
    merchant_id: string | null;
}

/** One row of GET /v1/routes/available-stops — a stop «Aprobar ruta» can put on a new route. */
export interface AvailableStop {
    id: string;
    address_text: string;
    address_detail: string | null;
    lat: number;
    lng: number;
    window_start: string | null;
    window_end: string | null;
    contact_name: string | null;
    contact_phone: string | null;
    customer_id: string | null;
    customer_address_id: string | null;
    merchant_id: string | null;
    /** A package is collected there: the route must end back at the branch (round_trip). */
    has_pickup: boolean;
    newest_shipment_at: string;
    actions: AvailableStopAction[];
    /**
     * On a merchant's pickup stop, how many delivery stops wait on this pickup: their packages are left out of
     * the list (and the stop, when nothing else waits there) until this stop is sent as `planned`. 0 elsewhere.
     */
    withheld_deliveries: number;
}

/** One page of GET /v1/routes/available-stops. */
export interface AvailableStopPage {
    data: AvailableStop[];
    meta: { count: number; has_more: boolean; next_cursor: string | null };
}

export type EndMode = "round_trip" | "end_at_stop" | "open_path";

/** How a route ends — `final_stop_id` only with end_at_stop. */
export interface RouteEnd {
    mode: EndMode;
    final_stop_id?: string;
}

/** The body of POST /v1/routes/preview and POST /v1/routes. */
export interface RouteBuildBody {
    driver_id: string;
    /** Stop ids — for a create, in the order the driver visits them. */
    stops: string[];
    end: RouteEnd;
}

/**
 * What the API corrected instead of refusing, in `warnings` of the preview's 200, the create's 201
 * and an edit's 200: end_mode_forced (a route with a pickup asked for another end and was made a
 * round trip), and on an edit route_completed and return_stop_kept.
 */
export interface RouteWarning {
    code: string;
    previous_end_mode?: EndMode;
    end_mode?: EndMode;
    /** return_stop_kept: why the end asked for was not applied, and which one was asked. */
    reason?: "courier_en_route" | "removal_failed";
    requested_end_mode?: EndMode;
    /** The stops sent that collect something: drop them for the route to end elsewhere. */
    pickup_stop_ids?: string[];
    /** Added by this example, not the API: those stops as the screen shows them (address and contact). */
    pickupNames?: string[];
    detail: string;
}

/** POST /v1/routes/preview: the optimizer's order and the whole drive — nothing is saved. */
export interface RoutePreview {
    stops: string[];
    distance_m: number;
    duration_s: number;
    warnings?: RouteWarning[];
}

/** PUT /v1/routes/{id}/stops and /end: the route as GET /v1/routes/{id} reads it after the edit, plus warnings. */
export type RouteEdited = RouteDetail & { warnings: RouteWarning[] };

/** The body of PUT /v1/routes/{id}/stops. */
export interface RouteStopsBody {
    version: number;
    /** The stops still to visit, in order — never the ones done, nor the return to the branch. */
    stops: string[];
    confirmed_loaded_shipment_ids?: string[];
    confirmed_at_branch_shipment_ids?: string[];
    confirm_completion?: true;
}

/** The body of PUT /v1/routes/{id}/end — `final_stop_id` only with end_at_stop. */
export interface RouteEndBody {
    version: number;
    mode: EndMode;
    final_stop_id?: string;
    confirm_completion?: true;
}
