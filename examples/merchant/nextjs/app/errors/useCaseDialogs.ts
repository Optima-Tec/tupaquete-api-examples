// The guide's popups: "Ver respuesta" opens a case's documented answer; "Probar" runs a live
// case first, then opens the calls it made.

import { useCallback, useState } from "react";
import { runLiveCase } from "./runLiveCase";
import type { ErrorCase } from "./types";

export type CaseDialog =
    | { kind: "example"; errorCase: ErrorCase }
    | { kind: "try"; errorCase: ErrorCase; ids: number[] };

export interface CaseDialogs {
    dialog: CaseDialog | null;
    /** The live case running now, if any: its button waits. */
    busyId: string | null;
    showExample: (errorCase: ErrorCase) => void;
    tryCase: (errorCase: ErrorCase) => void;
    close: () => void;
}

export function useCaseDialogs(): CaseDialogs {
    const [dialog, setDialog] = useState<CaseDialog | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    const showExample = useCallback((errorCase: ErrorCase) => setDialog({ kind: "example", errorCase }), []);
    const close = useCallback(() => setDialog(null), []);
    const tryCase = useCallback((errorCase: ErrorCase) => {
        const live = errorCase.live;
        if (!live) return;
        setBusyId(errorCase.id);
        void runLiveCase(live).then((ids) => {
            setBusyId(null);
            setDialog({ kind: "try", errorCase, ids });
        });
    }, []);

    return { dialog, busyId, showExample, tryCase, close };
}
