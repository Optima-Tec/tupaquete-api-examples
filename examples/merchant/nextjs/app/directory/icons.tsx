// The directory's icons — the same strokes the admin panel's screen uses.

const STROKE = {
    fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round",
} as const;

export function BookIcon() {
    return (
        <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
            <circle cx="12" cy="9" r="2.5" /><path d="M8.5 15a3.5 3.5 0 0 1 7 0" />
        </svg>
    );
}

export function PhoneIcon() {
    return (
        <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
            <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6.2 6.2l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
        </svg>
    );
}

export function MailIcon() {
    return (
        <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 7L2 7" />
        </svg>
    );
}

export function PinIcon() {
    return (
        <svg className="pin" viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
            <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" />
        </svg>
    );
}

export function EyeIcon() {
    return (
        <svg viewBox="0 0 24 24" {...STROKE} aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
        </svg>
    );
}

export function ChevronIcon() {
    return (
        <svg className="chev" viewBox="0 0 24 24" {...STROKE} aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    );
}
