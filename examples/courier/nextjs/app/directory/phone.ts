// How the directory reads what the operator types — the same reading the admin panel's
// search box makes. The API itself never guesses: it takes strict E.164 (`phone`) or a
// partial search (`q`), and this is where a local number becomes one of the two.

/** The country assumed for an 8-digit local number (Costa Rica). */
export const DEFAULT_COUNTRY = "506";

/** The typed number as the API wants it (strict E.164), or null while it is not a whole number. */
export function toE164(raw: string): string | null {
    const text = raw.trim();
    const digits = text.replace(/\D/g, "");
    if (text.startsWith("+")) return digits.length >= 7 && digits.length <= 15 ? `+${digits}` : null;
    if (digits.length === 8) return `+${DEFAULT_COUNTRY}${digits}`;
    if (digits.length > 8 && digits.length <= 15 && digits.startsWith(DEFAULT_COUNTRY)) return `+${digits}`;
    return null;
}

export interface SearchFilters {
    q?: string;
    phone?: string;
}

/**
 * What the search box asks the API for: a whole number is an exact `phone`, 3 digits or
 * 3 letters a partial `q`. `{}` is the whole catalogue; null means "still too short".
 */
export function searchFilters(raw: string): SearchFilters | null {
    const text = raw.trim();
    if (!text) return {};
    if (/^[\s\d+().-]+$/.test(text)) {
        const digits = text.replace(/\D/g, "");
        if (digits.length >= 7) {
            const hasCountry = text.startsWith("+") || (digits.length > 8 && digits.startsWith(DEFAULT_COUNTRY));
            return { phone: hasCountry ? `+${digits}` : `+${DEFAULT_COUNTRY}${digits}` };
        }
        return digits.length >= 3 ? { q: digits } : null;
    }
    return text.length >= 3 ? { q: text } : null;
}
