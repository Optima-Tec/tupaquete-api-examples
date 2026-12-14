// A text with the search term marked where it appears — as the admin highlights it.

import { markParts } from "./builder-logic";

export function Marked({ text, q }: { text: string; q: string }) {
    return <>{markParts(text, q).map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part))}</>;
}
