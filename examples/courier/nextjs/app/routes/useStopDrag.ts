"use client";

// Drag and drop, as in the admin: a stop from the left joins the route where it is dropped; a
// selected stop moves within the route, or leaves it when dropped back on the left. This hook
// only tracks what is being dragged and which box it is over; `onDrop` decides what it means.

import { type DragEvent, useRef, useState } from "react";

export type DropBox = "available" | "selected";

/** What is being dragged: an available stop to add, or a selected one to move. */
export interface StopDrag {
    kind: "add" | "move";
    id: string;
}

/** A selected stop's row carries its id here, so a drop knows whose place it takes. */
export const SELECTED_ATTR = "data-rb-sel";

export interface BoxHandlers {
    onDragOver: (event: DragEvent<HTMLElement>) => void;
    onDragLeave: (event: DragEvent<HTMLElement>) => void;
    onDrop: (event: DragEvent<HTMLElement>) => void;
}

export interface StopDragging {
    over: DropBox | null;
    start: (drag: StopDrag, event: DragEvent<HTMLElement>) => void;
    end: () => void;
    box: (kind: DropBox) => BoxHandlers;
}

export function useStopDrag(onDrop: (drag: StopDrag, box: DropBox, targetId: string | null) => void): StopDragging {
    const dragging = useRef<StopDrag | null>(null);
    const [over, setOver] = useState<DropBox | null>(null);

    function start(drag: StopDrag, event: DragEvent<HTMLElement>) {
        dragging.current = drag;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", drag.id);
    }
    function end() {
        dragging.current = null;
        setOver(null);
    }
    const box = (kind: DropBox): BoxHandlers => ({
        onDragOver: (event) => {
            if (!dragging.current) return;
            event.preventDefault();
            setOver(kind);
        },
        onDragLeave: (event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver((current) => (current === kind ? null : current));
        },
        onDrop: (event) => {
            const drag = dragging.current;
            dragging.current = null;
            if (!drag) return;
            event.preventDefault();
            setOver(null);
            const target = event.target instanceof Element ? event.target.closest(`[${SELECTED_ATTR}]`) : null;
            onDrop(drag, kind, target?.getAttribute(SELECTED_ATTR) ?? null);
        },
    });
    return { over, start, end, box };
}
