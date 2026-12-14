"use client";

// «Buscar paradas»: what is typed shows at once; the term the API is asked for (`q`) follows
// 300 ms after the last keystroke, trimmed — one call per pause, never one per letter.

import { useEffect, useState } from "react";

const DEBOUNCE_MS = 300;

export interface DebouncedSearch {
    /** What the box shows. */
    text: string;
    /** The term asked for, once typing pauses. */
    q: string;
    setText: (text: string) => void;
    /** Empty the box and the term at once (the builder starting over). */
    clear: () => void;
}

export function useDebouncedSearch(): DebouncedSearch {
    const [text, setText] = useState("");
    const [q, setQ] = useState("");
    useEffect(() => {
        const timer = setTimeout(() => setQ(text.trim()), DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [text]);
    const clear = () => { setText(""); setQ(""); };
    return { text, q, setText, clear };
}
