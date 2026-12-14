// Sample branches for "ver datos de ejemplo": what GET /v1/branches answers. The recipients of
// the sample come from the directory's own sample records (../directory/demo).

import type { Branch } from "./types";

export const DEMO_BRANCHES: Branch[] = [
    { id: "3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b", slug: "central", name: "Central", timezone: "America/Costa_Rica", active: true },
    { id: "7a2d3c4b-6e5f-4a81-9b0c-1d2e3f4a5b6c", slug: "escazu", name: "Escazú", timezone: "America/Costa_Rica", active: true },
];
