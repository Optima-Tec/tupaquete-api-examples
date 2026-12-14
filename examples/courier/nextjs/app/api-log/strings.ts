// The texts of the API popups — the call log, the "what the API returns" legend, the body
// preview, the signed request and the API notifications — in the three languages of the
// examples. The same values as the static viewers.

import type { Lang } from "../directory/types";

const es = {
    apiBtn: "Respuesta del API", apiLegendBtn: "Qué trae el API", apiBodyBtn: "Ver el JSON que se enviaría",
    apiLogTitle: "Respuesta del API",
    apiLogIntro: "Lo que este servidor le pidió al API en esta pantalla, y lo que el API respondió, de la más reciente a la más vieja. La firma la hace el servidor: el secreto nunca llega al navegador.",
    apiLogEmpty: "Todavía no hay llamadas en esta pantalla.",
    apiLogClear: "Limpiar",
    apiLogDemo: "Estás viendo datos de ejemplo: no hubo llamadas al API.",
    apiLogDemoBefore: "Estás viendo datos de ejemplo: ahora no se llama al API. Estas respuestas son de antes de prenderlos.",
    apiRequest: "Petición", apiResponse: "Respuesta", apiCopy: "Copiar", apiCopied: "✓ Copiado",
    apiAgo: (s: number) => (s < 60 ? `hace ${s} s` : `hace ${Math.floor(s / 60)} min`),
    apiBodyTitle: "El JSON que se enviaría",
    apiBodyIntro: "Este es el cuerpo exacto de POST /v1/shipments con lo que llevas en el asistente. Es lo que envía «Crear Envío».",
    apiToastCalls: (n: number): string => `${n} llamadas al API`, apiToastOpen: "Clic para ver la petición y la respuesta",
    apiToastsOn: "Notificaciones del API: activadas (clic para apagarlas)", apiToastsOff: "Notificaciones del API: apagadas (clic para activarlas)",
    apiToastAction: "Acción", apiToastTyped: (text: string): string => (text ? `Escribir «${text}»` : "Escribir"),
    apiSigned: "Petición firmada (la arma el servidor; la firma va recortada)", apiSignedString: "Texto que se firmó (método, ruta, hora, SHA-256 del cuerpo)",
    apiLegendTitle: "Qué trae el API",
    close: "Cerrar",
};

export type ApiLogStrings = typeof es;

const pt: ApiLogStrings = {
    apiBtn: "Resposta da API", apiLegendBtn: "O que a API traz", apiBodyBtn: "Ver o JSON que seria enviado",
    apiLogTitle: "Resposta da API",
    apiLogIntro: "O que este servidor pediu à API nesta tela, e o que a API respondeu, da mais recente para a mais antiga. A assinatura é feita no servidor: o segredo nunca chega ao navegador.",
    apiLogEmpty: "Ainda não há chamadas nesta tela.",
    apiLogClear: "Limpar",
    apiLogDemo: "Você está vendo dados de exemplo: não houve chamadas à API.",
    apiLogDemoBefore: "Você está vendo dados de exemplo: agora a API não é chamada. Estas respostas são de antes de ligá-los.",
    apiRequest: "Requisição", apiResponse: "Resposta", apiCopy: "Copiar", apiCopied: "✓ Copiado",
    apiAgo: (s: number) => (s < 60 ? `há ${s} s` : `há ${Math.floor(s / 60)} min`),
    apiBodyTitle: "O JSON que seria enviado",
    apiBodyIntro: "Este é o corpo exato de POST /v1/shipments com o que você preencheu no assistente. É o que «Criar Remessa» envia.",
    apiToastCalls: (n) => `${n} chamadas à API`, apiToastOpen: "Clique para ver a requisição e a resposta",
    apiToastsOn: "Notificações da API: ativadas (clique para desligar)", apiToastsOff: "Notificações da API: desligadas (clique para ativar)",
    apiToastAction: "Ação", apiToastTyped: (text) => (text ? `Digitar “${text}”` : "Digitar"),
    apiSigned: "Requisição assinada (montada pelo servidor; a assinatura vai cortada)", apiSignedString: "Texto assinado (método, rota, hora, SHA-256 do corpo)",
    apiLegendTitle: "O que a API traz",
    close: "Fechar",
};

const en: ApiLogStrings = {
    apiBtn: "API response", apiLegendBtn: "What the API returns", apiBodyBtn: "See the JSON that would be sent",
    apiLogTitle: "API response",
    apiLogIntro: "What this server asked the API on this screen, and what the API answered, newest first. The server signs: the secret never reaches the browser.",
    apiLogEmpty: "No calls on this screen yet.",
    apiLogClear: "Clear",
    apiLogDemo: "You are looking at sample data: no API calls were made.",
    apiLogDemoBefore: "You are looking at sample data: the API is not called now. These answers are from before you turned it on.",
    apiRequest: "Request", apiResponse: "Response", apiCopy: "Copy", apiCopied: "✓ Copied",
    apiAgo: (s: number) => (s < 60 ? `${s} s ago` : `${Math.floor(s / 60)} min ago`),
    apiBodyTitle: "The JSON that would be sent",
    apiBodyIntro: "This is the exact POST /v1/shipments body with what the wizard holds. It is what “Create Shipment” sends.",
    apiToastCalls: (n) => `${n} API calls`, apiToastOpen: "Click to see the request and the answer",
    apiToastsOn: "API notifications: on (click to turn off)", apiToastsOff: "API notifications: off (click to turn on)",
    apiToastAction: "Action", apiToastTyped: (text) => (text ? `Typing “${text}”` : "Typing"),
    apiSigned: "Signed request (built by the server; the signature is shortened)", apiSignedString: "The string that was signed (method, path, time, body SHA-256)",
    apiLegendTitle: "What the API returns",
    close: "Close",
};

export const API_LOG: Record<Lang, ApiLogStrings> = { es, en, pt };
