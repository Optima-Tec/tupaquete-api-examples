"use client";

// The "Errores y límites" screen: an intro card, the screen's "{ } Respuesta del API" toolbar,
// then one card per family listing its cases — the reference of the API's error answers.

import { ApiTools } from "../api-log/ApiTools";
import type { Actor, Lang } from "../directory/types";
import "../directory/directory.css";
import { ERR_FAMILY_ORDER, casesFor } from "./cases";
import { ErrorCaseRow } from "./ErrorCaseRow";
import { ExampleDialog } from "./ExampleDialog";
import { ERRORS } from "./strings";
import { TryDialog } from "./TryDialog";
import { type CaseDialog, useCaseDialogs } from "./useCaseDialogs";
import "./errors.css";

function OpenDialog({ lang, dialog, onClose }: { lang: Lang; dialog: CaseDialog; onClose: () => void }) {
    if (dialog.kind === "example") return <ExampleDialog lang={lang} errorCase={dialog.errorCase} onClose={onClose} />;
    return <TryDialog lang={lang} title={dialog.errorCase.text[lang][0]} ids={dialog.ids} onClose={onClose} />;
}

export function ErrorsGuide({ lang, actor }: { lang: Lang; actor: Actor }) {
    const t = ERRORS[lang];
    const cases = casesFor(actor);
    const { dialog, busyId, showExample, tryCase, close } = useCaseDialogs();
    const actions = { onTry: tryCase, onExample: showExample };
    return (
        <div className="errors-root">
            <section className="card err-intro">
                <h3 className="sec">{t.errTitle}</h3>
                <p className="api-lead">{t.errLead}</p>
            </section>
            <ApiTools lang={lang} screen="errors" isDemo={false} />
            {ERR_FAMILY_ORDER.map((family) => {
                const list = cases.filter((errorCase) => errorCase.family === family);
                if (list.length === 0) return null;
                return (
                    <section key={family} className="card err-family">
                        <h3 className="sec">{t.errFamilies[family]}</h3>
                        <ul className="err-list">
                            {list.map((errorCase) => (
                                <ErrorCaseRow key={errorCase.id} t={t} errorCase={errorCase} text={errorCase.text[lang]}
                                    busy={busyId === errorCase.id} actions={actions} />
                            ))}
                        </ul>
                    </section>
                );
            })}
            {dialog && <OpenDialog lang={lang} dialog={dialog} onClose={close} />}
        </div>
    );
}
