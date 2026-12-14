// The person's gestures, each opening an action (actions.ts) named after what was touched: a
// click (a route row after its driver, an error-guide case after its title), a submitted form,
// a changed select or checkbox, or typing ("Escribir «Laura»"). The listeners run in the
// capture phase, so the action is open before the page's own handler makes its calls. Clicks
// on the API chrome — the notifications, the popups, the bell, the theme and the language —
// open none, unless the control carries data-api-action: a popup's own request («Guardar» in
// «Cambiar conductor», the receipt's «Arma tu propia etiqueta» tab) is still the person's.

import { type ActionLabel, beginAction, continueTyping } from "./actions";

const CHROME = "[data-api-chrome], .api-toasts, .theme-btn, .lang";
/** A control inside the chrome whose click asks the API something of its own. */
const ACTION = "[data-api-action]";
const GENERIC: ActionLabel = { kind: "generic" };

function inChrome(el: Element): boolean {
    return Boolean(el.closest(CHROME));
}

/** The first line of what the element shows, up to 60 characters. */
function gestureLabel(el: Element | null): ActionLabel {
    if (!el) return GENERIC;
    const html = el as HTMLElement & { value?: string };
    const text = (el.getAttribute("aria-label") || html.innerText || el.textContent || html.value || "").trim();
    const line = text.split("\n").map((part) => part.trim()).find(Boolean)?.slice(0, 60);
    return line ? { kind: "named", text: line } : GENERIC;
}

function onClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    const el = target?.closest("button, a, [role=button], tr, summary, label, li");
    if (!el || (inChrome(el) && !el.closest(ACTION))) return;
    // A generic button ("Probar") is named after its case; a route row after its driver.
    const errorCase = el.closest(".err-case");
    if (errorCase) { beginAction(gestureLabel(errorCase.querySelector(".err-title"))); return; }
    const driver = el.closest("tr")?.querySelector(".rt-name");
    beginAction(gestureLabel(driver ?? el));
}

function onSubmit(event: SubmitEvent): void {
    const form = event.target instanceof HTMLFormElement ? event.target : null;
    // The button that sent it; a form with several buttons would otherwise lend the first one's name.
    const button = event.submitter ?? form?.querySelector("[type=submit]") ?? form?.querySelector("button") ?? null;
    beginAction(button ? gestureLabel(button) : GENERIC);
}

function onChange(event: Event): void {
    const el = event.target;
    const isSelect = el instanceof HTMLSelectElement;
    if (!(isSelect || (el instanceof HTMLInputElement && el.type === "checkbox")) || inChrome(el)) return;
    const label = el.getAttribute("aria-label") || el.labels?.[0]?.textContent || "";
    const picked = isSelect ? el.selectedOptions[0]?.textContent ?? "" : "";
    const text = [label.trim(), picked.trim()].filter(Boolean).join(": ").slice(0, 60);
    beginAction(text ? { kind: "named", text } : GENERIC);
}

/** Typing keeps one action open while the person types: the search it fires joins it. */
function onInput(event: Event): void {
    const el = event.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || inChrome(el)) return;
    if (el instanceof HTMLInputElement && el.type === "checkbox") return;
    const label: ActionLabel = { kind: "typed", text: el.value.trim().slice(0, 40) };
    if (!continueTyping(el, label)) beginAction(label, el);
}

/** Listen to the page's gestures; the returned function stops listening. */
export function listenToGestures(): () => void {
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("change", onChange, true);
    document.addEventListener("input", onInput, true);
    return () => {
        document.removeEventListener("click", onClick, true);
        document.removeEventListener("submit", onSubmit, true);
        document.removeEventListener("change", onChange, true);
        document.removeEventListener("input", onInput, true);
    };
}
