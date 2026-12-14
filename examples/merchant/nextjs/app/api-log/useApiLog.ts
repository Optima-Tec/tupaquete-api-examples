// One screen's calls, newest first — re-rendered as calls are made and their answers arrive.

import { useMemo, useSyncExternalStore } from "react";
import { type ApiLogEntry, type ApiScreen, getEntries, getServerEntries, subscribe } from "./store";

export function useApiLog(screen: ApiScreen): readonly ApiLogEntry[] {
    const all = useSyncExternalStore(subscribe, getEntries, getServerEntries);
    return useMemo(() => all.filter((entry) => entry.screen === screen), [all, screen]);
}
