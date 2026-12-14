// The "Errores y límites" screen's texts in the three languages of the examples.
// Copied from the static viewer (examples/shared/viewer-template.html, ERR_UI).

import type { Lang } from "../directory/types";
import type { ErrorFamily } from "./types";

const es = {
    navErrors: "Errores y límites", errorsName: "Guía de errores",
    errTitle: "Errores y límites",
    errLead: "Qué responde el API cuando algo no sale como se esperaba, qué significa y qué debe hacer tu sistema. Los casos con «Probar» se ejecutan de verdad con la llave de este servidor y no escriben nada: el API los rechaza antes.",
    errTry: "Probar", errExample: "Ver respuesta", errWhat: "Qué hacer", errReproduce: "Para verlo tú",
    errExampleNote: "Respuesta real del API (el request_id cambia en cada llamada).",
    errHeaders: "Encabezados", errLive: "en vivo", errDoc: "documentado", errBehaviour: "comportamiento",
    errFamilies: { auth: "Autenticación · ¿quién eres?", perms: "Permisos · sé quién eres, pero no puedes", isolation: "Aislamiento · eso no es tuyo", validation: "Datos inválidos", conflicts: "Conflictos y reintentos seguros", limits: "Límite de llamadas", server: "Fallas del servidor y comportamientos" } as Record<ErrorFamily, string>,
};

export type ErrorsStrings = typeof es;

const pt: ErrorsStrings = {
    navErrors: "Erros e limites", errorsName: "Guia de erros",
    errTitle: "Erros e limites",
    errLead: "O que a API responde quando algo não sai como esperado, o que significa e o que o seu sistema deve fazer. Os casos com “Testar” rodam de verdade com a chave deste servidor e não gravam nada: a API os recusa antes.",
    errTry: "Testar", errExample: "Ver resposta", errWhat: "O que fazer", errReproduce: "Para ver você mesmo",
    errExampleNote: "Resposta real da API (o request_id muda a cada chamada).",
    errHeaders: "Cabeçalhos", errLive: "ao vivo", errDoc: "documentado", errBehaviour: "comportamento",
    errFamilies: { auth: "Autenticação · quem é você?", perms: "Permissões · sei quem você é, mas não pode", isolation: "Isolamento · isso não é seu", validation: "Dados inválidos", conflicts: "Conflitos e novas tentativas seguras", limits: "Limite de chamadas", server: "Falhas do servidor e comportamentos" },
};

const en: ErrorsStrings = {
    navErrors: "Errors and limits", errorsName: "Error guide",
    errTitle: "Errors and limits",
    errLead: "What the API answers when things do not go as expected, what it means and what your system should do. The cases with “Try it” run for real with this server's key and write nothing: the API refuses them first.",
    errTry: "Try it", errExample: "See the answer", errWhat: "What to do", errReproduce: "To see it yourself",
    errExampleNote: "A real API answer (the request_id changes on every call).",
    errHeaders: "Headers", errLive: "live", errDoc: "documented", errBehaviour: "behaviour",
    errFamilies: { auth: "Authentication · who are you?", perms: "Permissions · I know who you are, but you can't", isolation: "Isolation · that is not yours", validation: "Invalid data", conflicts: "Conflicts and safe retries", limits: "Rate limit", server: "Server failures and behaviours" },
};

export const ERRORS: Record<Lang, ErrorsStrings> = { es, en, pt };
