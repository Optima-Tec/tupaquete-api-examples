// One stop on the route being built: its place in the order, the address and the contact, the
// «Parada final» flag when the route ends there, its type, and the button that takes it off.
// It is dragged to another place, or back to the left column to leave the route.

import type { DragEvent } from "react";
import { RB_ICON } from "./builder-icons";
import { builderKind } from "./builder-logic";
import type { BuilderView } from "./builder-view";
import { RT_ICON } from "./icons";
import type { AvailableStop } from "./types";
import { SELECTED_ATTR } from "./useStopDrag";

interface SelectedStopCardProps {
    view: BuilderView;
    stop: AvailableStop;
    position: number;
    isFinal: boolean;
    onRemove: (id: string) => void;
    onDragStart: (event: DragEvent<HTMLElement>) => void;
    onDragEnd: () => void;
}

export function SelectedStopCard({ view, stop, position, isFinal, onRemove, onDragStart, onDragEnd }: SelectedStopCardProps) {
    const { t, b } = view;
    const kind = builderKind(stop);
    return (
        <div className={`rb-sel ${kind}`} draggable {...{ [SELECTED_ATTR]: stop.id }} onDragStart={onDragStart} onDragEnd={onDragEnd}>
            <span className="rb-grip" aria-hidden="true">{RB_ICON.grip}</span>
            <span className={`rb-num ${kind}`}>{position}</span>
            <div className="rb-sel-main">
                <div className="rb-addr" title={stop.address_text}>{stop.address_text}</div>
                <div className="rb-sub">{[stop.contact_name, stop.contact_phone].filter(Boolean).join(" · ")}</div>
            </div>
            {isFinal && <span className="rb-final">{RB_ICON.flag}{b.rbFinalStop}</span>}
            <span className={`rb-type ${kind}`}>{t.rtType[kind]}</span>
            <button type="button" className="rb-remove" aria-label={t.rtRemoveStop} title={t.rtRemoveStop} onClick={() => onRemove(stop.id)}>
                {RT_ICON.minus}
            </button>
        </div>
    );
}
