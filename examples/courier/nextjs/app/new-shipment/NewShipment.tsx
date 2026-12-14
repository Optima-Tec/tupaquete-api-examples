"use client";

// The new-shipment demo — the admin panel's "Nuevo Envío" wizard: the type, three steps, and
// at the end "Crear Envío", which sends POST /v1/shipments through this server (the exact body
// opens in a popup beside it). A merchant key picks the branch from GET /v1/branches; a courier
// key creates in its own branch, and only for its direct recipients. The recipient comes from
// the directory (GET /v1/customers). Once created, «Imprimir recibo» opens the shipment's
// receipt (app/shipments/LabelDialog.tsx). It only ever calls our own Route Handlers.

import { useEffect, useState } from "react";
import { ApiTools } from "../api-log/ApiTools";
import { API_LOG } from "../api-log/strings";
import "../directory/directory.css";
import "./new-shipment.css";
import type { Actor, Lang } from "../directory/types";
import { LabelDialog } from "../shipments/LabelDialog";
import { SHIPMENTS } from "../shipments/strings";
import { currentStep, personName, shipmentBody, stepReady } from "./body";
import { BranchStep } from "./BranchStep";
import { CourierBranchStep } from "./CourierBranchStep";
import { CreateButton } from "./CreateButton";
import { CreatedCard } from "./CreatedCard";
import { CreateError } from "./CreateError";
import { DetailsStep } from "./DetailsStep";
import { NW_ICON } from "./icons";
import { Legend } from "./Legend";
import { PersonStep } from "./PersonStep";
import { ShipmentBodyButton } from "./ShipmentBodyButton";
import { StepIndicator } from "./StepIndicator";
import { NEW_SHIPMENT, type NewShipmentStrings } from "./strings";
import type { CreatedShipment, ShipmentType } from "./types";
import { type Branches, useBranches } from "./useBranches";
import { type ShipmentCreation, useCreateShipment } from "./useCreateShipment";
import { type RecipientSearch, useRecipientSearch } from "./useRecipientSearch";
import { useWizard, type Wizard } from "./useWizard";
import { WizardNav } from "./WizardNav";
import { DEMO_NOTICE } from "../demo-notice";

interface NewShipmentProps {
    lang: Lang;
    actor: Actor;
    /** The server forwards POST /v1/shipments (shipments:create in /api/status). */
    canCreate: boolean;
    /** The server forwards the label (shipments:label in /api/status): «Imprimir recibo» shows. */
    canLabel: boolean;
    /** "Rastrear este envío": the tracking tab, searching this tracking number. */
    onTrack: (trackingNumber: string) => void;
}

interface PanelProps {
    t: NewShipmentStrings;
    lang: Lang;
    actor: Actor;
    wizard: Wizard;
    branches: Branches;
    search: RecipientSearch;
    creation: ShipmentCreation;
    /** Why "Crear Envío" cannot be pressed; null when the server forwards it and the data is real. */
    gap: string | null;
    onTrack: (trackingNumber: string) => void;
    /** «Imprimir recibo» on the created card; null where the server does not forward the label. */
    print: { label: string; onPrint: (trackingNumber: string) => void } | null;
    onAnother: () => void;
}

/** The step on screen: branch, person or details. */
function StepBody({ t, actor, wizard, branches, search }: PanelProps) {
    const { w, patch } = wizard;
    const kind = currentStep(w);
    if (kind === "person") return <PersonStep t={t} wizard={wizard} search={search} />;
    if (kind === "details") return <DetailsStep t={t} wizard={wizard} branches={branches.list} actor={actor} />;
    if (actor === "courier") return <CourierBranchStep t={t} w={w} />;
    return <BranchStep t={t} w={w} branches={branches} onBranch={(branch) => patch({ branch })} onOrigin={(origin) => patch({ origin })} />;
}

/** The panel under the steps: the step, the refusal if the API gave one, and the buttons — or, once created, the success card. */
function WizardPanel(props: PanelProps) {
    const { t, lang, actor, wizard, creation, gap, onTrack, print, onAnother } = props;
    const { w, patch } = wizard;
    const { result } = creation;
    if (result?.status === 201) {
        const shipment = (result.payload as { data: CreatedShipment }).data;
        return <div className="nw-panel"><CreatedCard t={t} shipment={shipment} personName={personName(w)} onTrack={onTrack} print={print} onAnother={onAnother} /></div>;
    }
    const ready = stepReady(w, currentStep(w), actor);
    const body = shipmentBody(w, actor);
    return (
        <div className="nw-panel">
            <StepBody {...props} />
            {result && <CreateError t={t} result={result} onTrack={onTrack} />}
            <WizardNav t={t} step={w.step} ready={ready}
                onBack={() => patch({ step: Math.max(1, w.step - 1) })} onNext={() => patch({ step: Math.min(3, w.step + 1) })}
                last={<>
                    <ShipmentBodyButton t={API_LOG[lang]} body={body} />
                    <CreateButton t={t} gap={gap} ready={ready} submitting={creation.submitting} onCreate={() => creation.submit(body)} />
                </>} />
        </div>
    );
}

export function NewShipment({ lang, actor, canCreate, canLabel, onTrack }: NewShipmentProps) {
    const t = NEW_SHIPMENT[lang];
    const [demo, setDemo] = useState(false);
    const [printing, setPrinting] = useState<string | null>(null);
    const wizard = useWizard();
    const branches = useBranches(demo, actor === "merchant");
    const search = useRecipientSearch(demo, actor);
    const creation = useCreateShipment();
    const { w, patch } = wizard;

    // The first active branch comes preselected, as in the admin's wizard.
    useEffect(() => {
        const first = branches.list.find((b) => b.active);
        if (!w.branch && first) patch({ branch: first.slug });
    }, [branches.list, w.branch, patch]);

    function startOver(sample: boolean) {
        wizard.reset();
        search.reset();
        creation.reset();
        setDemo(sample);
    }
    function another() {
        wizard.reset(true);
        search.reset();
        creation.reset();
    }
    const pickType = (type: ShipmentType) => patch({ type, step: 1 });

    return (
        <div className="nw-root">
            <p className="hint">{actor === "courier" ? t.nwHintCourier : t.nwHint} · <a onClick={() => startOver(true)}>{t.demoLink}</a></p>
            <ApiTools lang={lang} screen="newShipment" isDemo={demo} legend={<Legend t={t} />} />
            {demo && <p className="notice demo"><strong>{t.nwDemoBanner}</strong> · <a onClick={() => startOver(false)}>{t.nwDemoBack}</a><br />{DEMO_NOTICE[lang]}</p>}
            <section className="nw-card">
                <div className="nw-head"><h2>{t.nwTitle}</h2><p>{t.nwSubtitle}</p></div>
                <div className="nw-body">
                    <div className="nw-toggle">
                        <button type="button" className={w.type === "delivery" ? "on" : ""} onClick={() => pickType("delivery")}>{NW_ICON.down}{t.nwDelivery}</button>
                        <button type="button" className={w.type === "pickup" ? "on" : ""} onClick={() => pickType("pickup")}>{NW_ICON.up}{t.nwPickup}</button>
                    </div>
                    <StepIndicator t={t} step={w.step} onGoto={(step) => patch({ step })} />
                    <WizardPanel t={t} lang={lang} actor={actor} wizard={wizard} branches={branches} search={search} creation={creation}
                        gap={demo ? t.nwCreateDemo : canCreate ? null : t.nwCreateGap} onTrack={onTrack} onAnother={another}
                        print={canLabel ? { label: SHIPMENTS[lang].shPrint, onPrint: setPrinting } : null} />
                </div>
            </section>
            {printing && <LabelDialog lang={lang} trackingNumber={printing} onClose={() => setPrinting(null)} />}
        </div>
    );
}
