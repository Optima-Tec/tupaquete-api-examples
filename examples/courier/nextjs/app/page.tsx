"use client";

// API demo — client component. It only ever talks to our own Route Handlers
// (app/api/**); the signing secret never reaches the browser. The customers
// directory lives in app/directory/, the routes screen in app/routes/, the new-shipment
// wizard in app/new-shipment/, the shipments list and its receipt in app/shipments/, the error
// guide in app/errors/.

import { type FormEvent, useEffect, useState } from "react";
import { ApiToasts } from "./api-log/ApiToasts";
import { ApiToastSwitch } from "./api-log/ApiToastSwitch";
import { ApiTools } from "./api-log/ApiTools";
import { copyToClipboard } from "./api-log/clipboard";
import { setApiScreen } from "./api-log/store";
import { CustomersCatalog } from "./directory/CustomersCatalog";
import { Directory } from "./directory/Directory";
import { DIRECTORY } from "./directory/strings";
import { ErrorsGuide } from "./errors/ErrorsGuide";
import { ERRORS } from "./errors/strings";
import { NewShipment } from "./new-shipment/NewShipment";
import { ShipmentsCatalog } from "./new-shipment/ShipmentsCatalog";
import { NEW_SHIPMENT } from "./new-shipment/strings";
import { RouteBuildCatalog } from "./routes/RouteBuildCatalog";
import { Routes } from "./routes/Routes";
import { RoutesCatalog } from "./routes/RoutesCatalog";
import { ROUTES } from "./routes/strings";
import { Shipments } from "./shipments/Shipments";
import { SHIPMENTS } from "./shipments/strings";

/** Which guide this viewer shows: the courier copy or the merchant copy of the examples. */
const ACTOR: "courier" | "merchant" = "courier";

/* ---------- API types (mirror the public contract) ---------- */

interface TrackingStop {
    type: "pickup" | "dropoff";
    address_text: string;
    status: "pending" | "in_progress" | "completed" | "failed";
    completed_at: string | null;
    failure_reason: string | null;
    window_start: string | null;
    window_end: string | null;
}

interface TrackingData {
    order_ref?: string | null;
    external_ref: string | null;
    tracking_number?: string | null;
    status: string;
    service_type: string;
    priority: string;
    created_at: string;
    updated_at: string;
    stops: TrackingStop[];
}

interface Problem {
    status?: number;
    title?: string;
    detail?: string;
    request_id?: string;
}

type Lang = "es" | "en" | "pt";

/** The sidebar's entries: the demo screens, the error guide and the docs pages. */
type Tab = "track" | "customers" | "routes" | "newShipment" | "shipments" | "errors" | "auth" | "endpoints";

type View =
    | { kind: "empty" }
    | { kind: "setup" }
    | { kind: "loading" }
    | { kind: "shipment"; data: TrackingData; isDemo: boolean }
    | { kind: "error"; status: number; problem: Problem | null };

/* ---------- i18n ---------- */

const STRINGS = {
    es: {
        subtitle: "Demo de integración — la firma HMAC se hace en el servidor (Route Handler)",
        placeholder: "Referencia del envío (p. ej. TP001)",
        search: "Consultar",
        hint: "Usa las credenciales del .env del servidor",
        demoLink: "ver datos de ejemplo",
        emptyTitle: "Consulta un envío",
        emptyBody: "Ingresa la referencia que usaste al crear el envío en el API.",
        demoTag: "EJEMPLO",
        idRef: "external_ref", idTracking: "tracking_number",
        idRefTitle: "La referencia que tu sistema definió al crear el envío (external_ref)",
        idOrderRef: "order_ref", idOrderRefTitle: "La referencia única del pedido en tu sistema (order_ref)",
        idTrackingTitle: "La guía interna que genera tupaquete.net — también sirve para consultar",
        service: "Servicio", priority: "Prioridad", created: "Creado", updated: "Actualizado",
        window: "Ventana", reason: "Motivo",
        notFoundTitle: "No encontramos ese envío",
        notFoundBody: "Verifica la referencia — debe ser la misma que enviaste al crear el envío.",
        authBody: "Credenciales rechazadas. Revisa el key id y el secreto en el .env del servidor.",
        authRevoked: "Esta llave fue revocada y ya no puede usarse. Crea una llave nueva en el panel → Integraciones y actualiza el .env del servidor.",
        authExpired: "Esta llave expiró. Crea o rota la llave en el panel → Integraciones y actualiza el .env.",
        authSignature: "La firma no corresponde: el secreto del .env no es el de esta llave. Si rotaste la llave, pega el secreto nuevo en el .env y reinicia el servidor.",
        authTimestamp: "El reloj de tu servidor está desfasado más de 5 minutos. Sincroniza la hora (NTP) y vuelve a intentar.",
        auth401Variants: "El detail del 401 te dice la causa exacta: «Invalid request signature» (secreto equivocado), «API key has been revoked» (llave revocada), «API key has expired» (llave expirada), «Request timestamp expired» (reloj desfasado) o «Missing or invalid authentication credentials» (key id desconocido).",
        genericBody: "No se pudo completar la consulta.",
        offline: "No se pudo contactar el servidor local. ¿Está corriendo?",
        setupTitle: "Falta configurar tus credenciales",
        setupIntro: "El servidor arrancó, pero no encontró tu key id ni tu secreto. Configúralo en 4 pasos:",
        setupStep1: "Abre una terminal en la carpeta de este ejemplo y copia la plantilla de credenciales:",
        setupStep2: "Crea tu llave en el panel de administración → Integraciones. El secreto se muestra una sola vez: cópialo en ese momento.",
        setupStep3: "Abre el archivo .env y pega tu key id y tu signing secret.",
        setupStep4: "Reinicia el servidor y recarga esta página.",
        setupNote: "Nunca compartas el secreto ni lo subas a un repositorio — es una contraseña.",
        copyBtn: "Copiar", copiedBtn: "✓ Copiado",
        errorTitle: "Error",
        footer: "Tu secreto de firma nunca llega al navegador — el Route Handler firma cada petición en el servidor.",
        docs: "Referencia del API:",
        locale: "es-CR",
        navDemos: "Demos",
        navDocs: "Documentación",
        navAuth: "Autenticación y firma",
        navEndpoints: "Endpoints",
        catalogTitle: "Endpoints disponibles",
        catalogLead: "Cada operación se expande a sus parámetros y respuestas. La referencia interactiva completa se genera del contrato OpenAPI y siempre está al día.",
        trackApiName: "Rastreo de envíos",
        authTitle: "Autenticación en 30 segundos",
        authLead: "Cada petición se firma con HMAC-SHA256 usando tu secreto, sobre este string (método, ruta con query, timestamp en milisegundos y hash SHA-256 del body):",
        thValue: "Valor",
        hdrKeyId: "Tu key id (tpk_…), del panel de administración → Integraciones.",
        hdrTimestamp: "Epoch Unix en milisegundos. Si se sale de la ventana de ±5 minutos, el API rechaza la petición — mantén el reloj sincronizado (NTP).",
        hdrSignature: "HMAC-SHA256 del string de firma, en hexadecimal.",
        actorCourier: "Integración del courier",
        actorMerchant: "Integración de comercio",
        guideCourierTitle: "Tu llave: la del courier",
        guideCourierText1: "Actúa como todo tu negocio: ve todos los envíos y destinatarios, incluidos los que tus comercios registren por API. Puedes emitir una llave por sistema o por sucursal desde tu panel → Integraciones.",
        guideCourierText2: "Las llaves de tus comercios también las emites tú, desde el panel de cada comercio; cada una ve solo lo de ese comercio. Si desactivas un comercio, sus llaves quedan revocadas en ese momento.",
        guideMerchantTitle: "Tu llave: la de tu comercio",
        guideMerchantText1: "La emite tu courier y actúa solo como tu comercio: ves únicamente tus envíos y destinatarios, nunca los de otro comercio del mismo courier.",
        guideMerchantText2: "Los permisos se fijan al emitirla. Si necesitas uno más, pídele a tu courier una llave nueva; rotar solo cambia el secreto. Si tu courier desactiva tu comercio, la llave deja de funcionar.",
        credScopesTitle: "Permisos",
        credScopesLead: "Cada llave lleva un conjunto fijo de permisos, elegido al emitirla, por recurso y acción:",
        thRead: "Consultar",
        thWrite: "Crear",
        credScopeShipments: "Envíos",
        credScopeCustomers: "Destinatarios",
        credRule2: "Cada endpoint exige un permiso; sin él la respuesta es 403 insufficient_scope. Tener permiso de crear no implica tener el de consultar.",
        tagAvailable: "disponible",
        trackApiDesc: "Consulta el estado de un envío y su cronología parada por parada. Acepta la guía interna (TP-…), la referencia del pedido (order_ref) o la referencia libre (external_ref) que tu sistema mandó al crearlo.",
        paramsTitle: "Parámetros",
        thParam: "Parámetro", thWhere: "Dónde", thType: "Tipo", thDesc: "Descripción",
        required: "requerido",
        paramIdentifier: "La guía interna (formato TP-…), el order_ref o el external_ref con que tu sistema creó el envío, probados en ese orden; si una referencia se repite, gana el envío más reciente. La guía no distingue mayúsculas de minúsculas; las referencias sí.",
        responsesTitle: "Respuestas",
        resp200: "Envío encontrado — estado + cronología",
        resp404: "La referencia no existe",
        resp401: "Firma o credenciales inválidas",
        resp429: "Se superó el límite de peticiones",
        rateLimitText: "Si te pasas del límite de peticiones, el 429 trae el header Retry-After con los segundos de espera. Los ejemplos esperan ese tiempo y reintentan una vez por su cuenta.",
        scalarLink: "Referencia interactiva completa (Scalar) →",
        shipment: { assigned: "Asignado", in_transit: "En tránsito", delivered: "Entregado", failed: "Fallido", cancelled: "Cancelado" } as Record<string, string>,
        stop: { pending: "Pendiente", in_progress: "En curso", completed: "Completada", failed: "Fallida" } as Record<string, string>,
        stopType: { pickup: "Recolección", dropoff: "Entrega" } as Record<string, string>,
        serviceType: { branch_to_customer: "Sucursal → cliente", customer_to_branch: "Cliente → sucursal", walk_in: "Ventanilla", door_to_door: "Puerta a puerta" } as Record<string, string>,
        priorityType: { critical: "Crítica", high: "Alta", medium: "Media", low: "Baja" } as Record<string, string>,
        failureReason: { recipient_absent: "Destinatario ausente", wrong_address: "Dirección incorrecta", damaged: "Paquete dañado", customer_refused: "Rechazado por el cliente", other: "Otro" } as Record<string, string>,
    },
    en: {
        subtitle: "Integration demo — HMAC signing happens on the server (Route Handler)",
        placeholder: "Shipment reference (e.g. TP001)",
        search: "Track",
        hint: "Queries use the credentials from the server's .env",
        demoLink: "view sample data",
        emptyTitle: "Track a shipment",
        emptyBody: "Enter the reference you supplied when the shipment was created.",
        demoTag: "SAMPLE",
        idRef: "external_ref", idTracking: "tracking_number",
        idRefTitle: "The reference your system defined when creating the shipment (external_ref)",
        idOrderRef: "order_ref", idOrderRefTitle: "Your system's unique order reference (order_ref)",
        idTrackingTitle: "The internal tracking number generated by tupaquete.net — also valid for lookups",
        service: "Service", priority: "Priority", created: "Created", updated: "Updated",
        window: "Window", reason: "Reason",
        notFoundTitle: "Shipment not found",
        notFoundBody: "Check the reference — it must match the one sent when the shipment was created.",
        authBody: "Credentials rejected. Check the key id and secret in the server's .env.",
        authRevoked: "This key has been revoked and can no longer be used. Create a new key in the admin panel → Integrations and update the server's .env.",
        authExpired: "This key has expired. Create or rotate the key in the panel → Integrations and update the .env.",
        authSignature: "The signature doesn't match: the secret in .env is not this key's. If you rotated the key, paste the new secret into .env and restart the server.",
        authTimestamp: "Your server's clock is off by more than 5 minutes. Sync the time (NTP) and try again.",
        auth401Variants: "The 401 detail tells you the exact cause: 'Invalid request signature' (wrong secret), 'API key has been revoked', 'API key has expired', 'Request timestamp expired' (clock skew) or 'Missing or invalid authentication credentials' (unknown key id).",
        genericBody: "The request could not be completed.",
        offline: "Could not reach the local server. Is it running?",
        setupTitle: "Credentials not configured yet",
        setupIntro: "The server is up, but no key id or secret was found. Set it up in 4 steps:",
        setupStep1: "Open a terminal in this example's folder and copy the credentials template:",
        setupStep2: "Create your key in the admin panel → Integrations. The secret is shown only once: copy it right then.",
        setupStep3: "Open the .env file and paste your key id and signing secret.",
        setupStep4: "Restart the server and reload this page.",
        setupNote: "Never share the secret or commit it to a repository — it's a password.",
        copyBtn: "Copy", copiedBtn: "✓ Copied",
        errorTitle: "Error",
        footer: "Your signing secret never reaches the browser — the Route Handler signs every request on the server.",
        docs: "API reference:",
        locale: "en-US",
        navDemos: "Demos",
        navDocs: "Documentation",
        navAuth: "Authentication & signing",
        navEndpoints: "Endpoints",
        catalogTitle: "Available endpoints",
        catalogLead: "Each operation expands into its parameters and responses. The full interactive reference is generated from the OpenAPI contract and always current.",
        trackApiName: "Shipment tracking",
        authTitle: "Authentication in 30 seconds",
        authLead: "Every request is signed with HMAC-SHA256 using your secret, over this string (method, path with query, timestamp in milliseconds, and the SHA-256 hash of the body):",
        thValue: "Value",
        hdrKeyId: "Your key id (tpk_…), from the admin panel → Integrations.",
        hdrTimestamp: "Unix epoch in milliseconds. Outside the ±5 minute window the API rejects the request — keep your clock NTP-synced.",
        hdrSignature: "Hex HMAC-SHA256 of the signing string.",
        actorCourier: "Courier integration",
        actorMerchant: "Merchant integration",
        guideCourierTitle: "Your key: the courier's",
        guideCourierText1: "Acts as your whole business: sees every shipment and customer, including what your merchants register through the API. Issue one key per system or per branch from your admin → Integrations.",
        guideCourierText2: "Your merchants' keys are issued by you too, from each merchant's panel; each one sees only that merchant's data. Deactivating a merchant revokes its keys at that moment.",
        guideMerchantTitle: "Your key: your merchant's",
        guideMerchantText1: "Issued by your courier, it acts as your merchant only: you see your own shipments and customers, never another merchant's of the same courier.",
        guideMerchantText2: "Permissions are fixed when the key is issued. Need another one? Ask your courier for a new key; rotating only changes the secret. If your courier deactivates your merchant, the key stops working.",
        credScopesTitle: "Permissions",
        credScopesLead: "Every key carries a fixed set of permissions, chosen when it is issued, by resource and action:",
        thRead: "Read",
        thWrite: "Write",
        credScopeShipments: "Shipments",
        credScopeCustomers: "Customers",
        credRule2: "Every endpoint requires one permission; without it the answer is 403 insufficient_scope. Write does not imply read.",
        tagAvailable: "available",
        trackApiDesc: "Look up a shipment's status and per-stop timeline. Accepts the internal tracking number (TP-…), the order reference (order_ref) or the free reference (external_ref) your system sent when creating it.",
        paramsTitle: "Parameters",
        thParam: "Parameter", thWhere: "In", thType: "Type", thDesc: "Description",
        required: "required",
        paramIdentifier: "The internal tracking number (TP-… format), the order_ref or the external_ref your system created the shipment with, tried in that order; when a reference repeats, the most recent shipment wins. The tracking number is not case-sensitive; the references are.",
        responsesTitle: "Responses",
        resp200: "Shipment found — status + timeline",
        resp404: "The reference does not exist",
        resp401: "Invalid signature or credentials",
        resp429: "Rate limit exceeded",
        rateLimitText: "If you go over the request limit, the 429 carries a Retry-After header with the seconds to wait. The examples wait that long and retry once on their own.",
        scalarLink: "Full interactive reference (Scalar) →",
        shipment: { assigned: "Assigned", in_transit: "In transit", delivered: "Delivered", failed: "Failed", cancelled: "Cancelled" } as Record<string, string>,
        stop: { pending: "Pending", in_progress: "In progress", completed: "Completed", failed: "Failed" } as Record<string, string>,
        stopType: { pickup: "Pickup", dropoff: "Dropoff" } as Record<string, string>,
        serviceType: { branch_to_customer: "Branch → customer", customer_to_branch: "Customer → branch", walk_in: "Walk-in", door_to_door: "Door to door" } as Record<string, string>,
        priorityType: { critical: "Critical", high: "High", medium: "Medium", low: "Low" } as Record<string, string>,
        failureReason: { recipient_absent: "Recipient absent", wrong_address: "Wrong address", damaged: "Damaged package", customer_refused: "Refused by customer", other: "Other" } as Record<string, string>,
    },
    pt: {
        subtitle: "Demonstração de integração — a assinatura HMAC acontece no servidor (Route Handler)",
        placeholder: "Referência da remessa (ex.: TP001)",
        search: "Rastrear",
        hint: "As consultas usam as credenciais do .env do servidor",
        demoLink: "ver dados de exemplo",
        emptyTitle: "Rastreie uma remessa",
        emptyBody: "Informe a referência usada ao criar a remessa na API.",
        demoTag: "EXEMPLO",
        idRef: "external_ref", idTracking: "tracking_number",
        idRefTitle: "A referência que seu sistema definiu ao criar a remessa (external_ref)",
        idOrderRef: "order_ref", idOrderRefTitle: "A referência única do pedido no seu sistema (order_ref)",
        idTrackingTitle: "A guia interna gerada por tupaquete.net — também vale para consultas",
        service: "Serviço", priority: "Prioridade", created: "Criada", updated: "Atualizada",
        window: "Janela", reason: "Motivo",
        notFoundTitle: "Remessa não encontrada",
        notFoundBody: "Verifique a referência — deve ser a mesma enviada ao criar a remessa.",
        authBody: "Credenciais rejeitadas. Verifique o key id e o segredo no .env do servidor.",
        authRevoked: "Esta chave foi revogada e não pode mais ser usada. Crie uma nova chave no painel → Integrações e atualize o .env do servidor.",
        authExpired: "Esta chave expirou. Crie ou rotacione a chave no painel → Integrações e atualize o .env.",
        authSignature: "A assinatura não confere: o segredo no .env não é o desta chave. Se você rotacionou a chave, cole o novo segredo no .env e reinicie o servidor.",
        authTimestamp: "O relógio do seu servidor está defasado em mais de 5 minutos. Sincronize a hora (NTP) e tente novamente.",
        auth401Variants: "O detail do 401 informa a causa exata: 'Invalid request signature' (segredo errado), 'API key has been revoked' (chave revogada), 'API key has expired' (chave expirada), 'Request timestamp expired' (relógio defasado) ou 'Missing or invalid authentication credentials' (key id desconhecido).",
        genericBody: "Não foi possível concluir a consulta.",
        offline: "Não foi possível contatar o servidor local. Ele está em execução?",
        setupTitle: "Faltam configurar suas credenciais",
        setupIntro: "O servidor subiu, mas não encontrou seu key id nem seu segredo. Configure em 4 passos:",
        setupStep1: "Abra um terminal na pasta deste exemplo e copie o modelo de credenciais:",
        setupStep2: "Crie sua chave no painel de administração → Integrações. O segredo aparece uma única vez: copie-o na hora.",
        setupStep3: "Abra o arquivo .env e cole seu key id e seu signing secret.",
        setupStep4: "Reinicie o servidor e recarregue esta página.",
        setupNote: "Nunca compartilhe o segredo nem o envie a um repositório — é uma senha.",
        copyBtn: "Copiar", copiedBtn: "✓ Copiado",
        errorTitle: "Erro",
        footer: "Seu segredo de assinatura nunca chega ao navegador — o Route Handler assina cada requisição no servidor.",
        docs: "Referência da API:",
        locale: "pt-BR",
        navDemos: "Demos",
        navDocs: "Documentação",
        navAuth: "Autenticação e assinatura",
        navEndpoints: "Endpoints",
        catalogTitle: "Endpoints disponíveis",
        catalogLead: "Cada operação se expande em seus parâmetros e respostas. A referência interativa completa é gerada do contrato OpenAPI e está sempre atualizada.",
        trackApiName: "Rastreamento de remessas",
        authTitle: "Autenticação em 30 segundos",
        authLead: "Cada requisição é assinada com HMAC-SHA256 usando seu segredo, sobre este string (método, caminho com query, timestamp em milissegundos e o hash SHA-256 do body):",
        thValue: "Valor",
        hdrKeyId: "Seu key id (tpk_…), do painel de administração → Integrações.",
        hdrTimestamp: "Epoch Unix em milissegundos. Fora da janela de ±5 minutos, a API rejeita a requisição — mantenha o relógio sincronizado (NTP).",
        hdrSignature: "HMAC-SHA256 do string de assinatura, em hexadecimal.",
        actorCourier: "Integração do courier",
        actorMerchant: "Integração de comércio",
        guideCourierTitle: "A sua chave: a do courier",
        guideCourierText1: "Atua como o seu negócio inteiro: vê todos os envios e destinatários, incluindo o que os seus comércios registrarem pela API. Emita uma chave por sistema ou por filial no seu painel → Integrações.",
        guideCourierText2: "As chaves dos seus comércios também são emitidas por você, no painel de cada comércio; cada uma vê apenas os dados desse comércio. Desativar um comércio revoga as suas chaves nesse momento.",
        guideMerchantTitle: "A sua chave: a do seu comércio",
        guideMerchantText1: "Emitida pelo seu courier, atua apenas como o seu comércio: você vê só os seus envios e destinatários, nunca os de outro comércio do mesmo courier.",
        guideMerchantText2: "As permissões são fixadas ao emitir a chave. Precisa de outra? Peça ao seu courier uma chave nova; rotacionar só troca o segredo. Se o seu courier desativar o seu comércio, a chave deixa de funcionar.",
        credScopesTitle: "Permissões",
        credScopesLead: "Cada chave carrega um conjunto fixo de permissões, escolhido ao emiti-la, por recurso e ação:",
        thRead: "Consultar",
        thWrite: "Criar",
        credScopeShipments: "Envios",
        credScopeCustomers: "Destinatários",
        credRule2: "Cada endpoint exige uma permissão; sem ela a resposta é 403 insufficient_scope. Poder criar não implica poder consultar.",
        tagAvailable: "disponível",
        trackApiDesc: "Consulte o status de uma remessa e sua linha do tempo parada por parada. Aceita a guia interna (TP-…), a referência do pedido (order_ref) ou a referência livre (external_ref) que seu sistema enviou ao criá-la.",
        paramsTitle: "Parâmetros",
        thParam: "Parâmetro", thWhere: "Onde", thType: "Tipo", thDesc: "Descrição",
        required: "obrigatório",
        paramIdentifier: "A guia interna (formato TP-…), o order_ref ou o external_ref com que seu sistema criou a remessa, testados nessa ordem; se uma referência se repete, vale a remessa mais recente. A guia não diferencia maiúsculas de minúsculas; as referências, sim.",
        responsesTitle: "Respostas",
        resp200: "Remessa encontrada — status + linha do tempo",
        resp404: "A referência não existe",
        resp401: "Assinatura ou credenciais inválidas",
        resp429: "Limite de requisições excedido",
        rateLimitText: "Se você passar do limite de requisições, o 429 traz o header Retry-After com os segundos de espera. Os exemplos aguardam esse tempo e tentam de novo uma vez, por conta própria.",
        scalarLink: "Referência interativa completa (Scalar) →",
        shipment: { assigned: "Atribuída", in_transit: "Em trânsito", delivered: "Entregue", failed: "Falhou", cancelled: "Cancelada" } as Record<string, string>,
        stop: { pending: "Pendente", in_progress: "Em andamento", completed: "Concluída", failed: "Falhou" } as Record<string, string>,
        stopType: { pickup: "Coleta", dropoff: "Entrega" } as Record<string, string>,
        serviceType: { branch_to_customer: "Filial → cliente", customer_to_branch: "Cliente → filial", walk_in: "Balcão", door_to_door: "Porta a porta" } as Record<string, string>,
        priorityType: { critical: "Crítica", high: "Alta", medium: "Média", low: "Baixa" } as Record<string, string>,
        failureReason: { recipient_absent: "Destinatário ausente", wrong_address: "Endereço incorreto", damaged: "Pacote danificado", customer_refused: "Recusado pelo cliente", other: "Outro" } as Record<string, string>,
    },
} as const;

const STATUS_COLORS = {
    shipment: { assigned: "var(--brand)", in_transit: "var(--brand)", delivered: "var(--success)", failed: "var(--error)", cancelled: "var(--pending)" } as Record<string, string>,
    stop: { pending: "var(--pending)", in_progress: "var(--brand)", completed: "var(--success)", failed: "var(--error)" } as Record<string, string>,
};

const DEMO_DATA: TrackingData = {
    external_ref: "DEMO-001",
    tracking_number: "TP-20260729-DEMO02",
    status: "in_transit",
    service_type: "door_to_door",
    priority: "high",
    created_at: "2026-07-29T14:05:00+00:00",
    updated_at: "2026-07-30T15:42:00+00:00",
    stops: [
        {
            type: "pickup", address_text: "Barrio Escalante, San José",
            status: "completed", completed_at: "2026-07-30T14:10:00+00:00",
            failure_reason: null, window_start: null, window_end: null,
        },
        {
            type: "dropoff", address_text: "Ciudad Quesada, San Carlos, Alajuela",
            status: "pending", completed_at: null, failure_reason: null,
            window_start: "2026-07-30T19:00:00+00:00", window_end: "2026-07-30T22:00:00+00:00",
        },
    ],
};

/* ---------- page ---------- */

export default function TrackingViewer() {
    const [lang, setLang] = useState<Lang>("es");
    const [themeOverride, setThemeOverride] = useState<"light" | "dark" | null>(null);
    const [systemDark, setSystemDark] = useState(false);
    const [reference, setReference] = useState("");
    const [view, setView] = useState<View>({ kind: "empty" });
    const [tab, setTab] = useState<Tab>("track");
    // Which demos this server implements (GET /api/status): "Rutas" shows only where GET /v1/routes is forwarded,
    // "Nuevo envío" only where POST /v1/shipments is, «Envíos» only where GET /v1/shipments is.
    const [demos, setDemos] = useState<string[]>([]);

    const t = STRINGS[lang];

    useEffect(() => {
        const savedLang = localStorage.getItem("tp_lang") as Lang | null;
        const browser = (navigator.language || "es").toLowerCase();
        setLang(savedLang && savedLang in STRINGS
            ? savedLang
            : browser.startsWith("es") ? "es" : browser.startsWith("pt") ? "pt" : "en");
        const savedTheme = localStorage.getItem("tp_theme");
        if (savedTheme === "light" || savedTheme === "dark") setThemeOverride(savedTheme);
        const media = matchMedia("(prefers-color-scheme: dark)");
        setSystemDark(media.matches);
        const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
        media.addEventListener("change", onChange);
        fetch("/api/status")
            .then((response) => response.json())
            .then((status: { configured?: boolean; demos?: string[] }) => {
                setDemos(status.demos ?? []);
                if (status.configured === false) {
                    setView((current) => (current.kind === "empty" ? { kind: "setup" } : current));
                }
            })
            .catch(() => {});
        return () => media.removeEventListener("change", onChange);
    }, []);

    useEffect(() => {
        document.documentElement.lang = lang;
        if (themeOverride) document.documentElement.dataset.theme = themeOverride;
    }, [lang, themeOverride]);

    const effectiveTheme = themeOverride ?? (systemDark ? "dark" : "light");

    function pickLang(code: Lang) {
        setLang(code);
        localStorage.setItem("tp_lang", code);
    }

    /** Show a tab — a demo screen first tells the API log it is the one calling now. */
    function openTab(next: Tab) {
        if (next !== "auth" && next !== "endpoints") setApiScreen(next);
        setTab(next);
    }

    function toggleTheme() {
        const next = effectiveTheme === "dark" ? "light" : "dark";
        setThemeOverride(next);
        localStorage.setItem("tp_theme", next);
    }

    function track(event: FormEvent) {
        event.preventDefault();
        void lookUp(reference.trim());
    }

    /** From the routes screen or the new-shipment card: a shipment, tracked in the tracking view. */
    function trackFromRoute(trackingNumber: string) {
        setReference(trackingNumber);
        openTab("track");
        void lookUp(trackingNumber);
    }

    async function lookUp(ref: string) {
        if (!ref) return;
        setView({ kind: "loading" });
        try {
            const response = await fetch(`/api/track?ref=${encodeURIComponent(ref)}`);
            const payload = await response.json().catch(() => null);
            const problem = payload as (Problem & { code?: string }) | null;
            setView(response.ok
                ? { kind: "shipment", data: (payload as { data: TrackingData }).data, isDemo: false }
                : response.status === 503 && problem?.code === "not_configured"
                    ? { kind: "setup" }
                    : { kind: "error", status: response.status, problem });
        } catch {
            setView({ kind: "error", status: 0, problem: null });
        }
    }

    const formatDate = (iso: string | null) => iso
        ? new Date(iso).toLocaleString(t.locale, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
        : null;

    return (
        <>
            <header className="app">
                <div className="header-inner">
                    <Logo />
                    <div>
                        <h1><span>Tu</span>Paquete · API <span className="stack-badge">Next.js</span> <span className="stack-badge">{ACTOR === "courier" ? t.actorCourier : t.actorMerchant}</span></h1>
                        <p>{t.subtitle}</p>
                    </div>
                    <div className="lang" role="group" aria-label="Idioma / Language / Idioma">
                        {(["es", "en", "pt"] as const).map((code) => (
                            <button key={code} type="button"
                                className={lang === code ? "active" : ""}
                                onClick={() => pickLang(code)}>
                                {code.toUpperCase()}
                            </button>
                        ))}
                    </div>
                    <ApiToastSwitch lang={lang} />
                    <button className="theme-btn" type="button" aria-label="Tema / Theme" onClick={toggleTheme}>
                        {effectiveTheme === "dark" ? <SunIcon /> : <MoonIcon />}
                    </button>
                </div>
            </header>

            <main className={tab === "routes" || tab === "customers" ? "wide" : undefined}>
                <div className="layout">
                <aside className="sidenav">
                    <div className="nav-group">
                        <h5>{t.navDemos}</h5>
                        <button type="button" className={`nav-item ${tab === "track" ? "active" : ""}`} onClick={() => openTab("track")}>{t.trackApiName}</button>
                        <button type="button" className={`nav-item ${tab === "customers" ? "active" : ""}`} onClick={() => openTab("customers")}>{DIRECTORY[lang].navCustomers}</button>
                        {demos.includes("routes") && (
                            <button type="button" className={`nav-item ${tab === "routes" ? "active" : ""}`} onClick={() => openTab("routes")}>{ROUTES[lang].routesApiName}</button>
                        )}
                        {demos.includes("shipments:create") && (
                            <button type="button" className={`nav-item ${tab === "newShipment" ? "active" : ""}`} onClick={() => openTab("newShipment")}>{NEW_SHIPMENT[lang].newShipmentName}</button>
                        )}
                        {demos.includes("shipments") && (
                            <button type="button" className={`nav-item ${tab === "shipments" ? "active" : ""}`} onClick={() => openTab("shipments")}>{SHIPMENTS[lang].shipmentsNavName}</button>
                        )}
                    </div>
                    <div className="nav-group">
                        <h5>{ERRORS[lang].navErrors}</h5>
                        <button type="button" className={`nav-item ${tab === "errors" ? "active" : ""}`} onClick={() => openTab("errors")}>{ERRORS[lang].errorsName}</button>
                    </div>
                    <div className="nav-group">
                        <h5>{t.navDocs}</h5>
                        <button type="button" className={`nav-item ${tab === "auth" ? "active" : ""}`} onClick={() => openTab("auth")}>{t.navAuth}</button>
                        <button type="button" className={`nav-item ${tab === "endpoints" ? "active" : ""}`} onClick={() => openTab("endpoints")}>{t.navEndpoints}</button>
                    </div>
                </aside>

                <div className="content">
                {tab === "track" && (
                    <div>
                        <form className="search" onSubmit={track}>
                            <input value={reference} onChange={(event) => setReference(event.target.value)}
                                placeholder={t.placeholder} autoComplete="off" spellCheck={false} required />
                            <button type="submit" disabled={view.kind === "loading"}>{t.search}</button>
                        </form>
                        <p className="hint">
                            {t.hint} · <a onClick={() => { setReference(""); setView({ kind: "shipment", data: DEMO_DATA, isDemo: true }); }}>{t.demoLink}</a>
                        </p>
                        <ApiTools lang={lang} screen="track" isDemo={view.kind === "shipment" && view.isDemo} />

                        <section className="card">
                            {view.kind === "loading" && <div className="spinner" role="status" />}
                            {view.kind === "empty" && <EmptyState t={t} />}
                            {view.kind === "setup" && <SetupCard t={t} />}
                            {view.kind === "shipment" && <ShipmentCard data={view.data} isDemo={view.isDemo} t={t} formatDate={formatDate} />}
                            {view.kind === "error" && <ErrorCard status={view.status} problem={view.problem} t={t} />}
                        </section>
                    </div>
                )}

                {tab === "customers" && <Directory lang={lang} actor={ACTOR} />}
                {tab === "routes" && <Routes lang={lang} canDrivers={demos.includes("drivers")} canBuild={demos.includes("routes:build")}
                    canChangeDriver={demos.includes("routes:driver")} canEdit={demos.includes("routes:edit")} onTrack={trackFromRoute} />}
                {tab === "newShipment" && <NewShipment lang={lang} actor={ACTOR} canCreate={demos.includes("shipments:create")}
                    canLabel={demos.includes("shipments:label")} onTrack={trackFromRoute} />}
                {tab === "shipments" && <Shipments lang={lang} canLabel={demos.includes("shipments:label")} />}
                {tab === "errors" && <ErrorsGuide lang={lang} actor={ACTOR} />}
                {tab === "auth" && <ApiCatalog t={t} lang={lang} section="auth" />}
                {tab === "endpoints" && <ApiCatalog t={t} lang={lang} section="endpoints" />}
                </div>
                </div>
            </main>

            <footer>
                {t.footer}<br />
                {t.docs} <a href="https://api.tupaquete.net/v1/docs" target="_blank" rel="noopener noreferrer">api.tupaquete.net/v1/docs</a>
            </footer>
            <ApiToasts lang={lang} />
        </>
    );
}

/* ---------- sub-components ---------- */

type Strings = (typeof STRINGS)[Lang];

function SetupCard({ t }: { t: Strings }) {
    const [os, setOs] = useState<"unix" | "win">("unix");
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (navigator.userAgent.includes("Windows")) setOs("win");
    }, []);
    const command = os === "unix" ? "cp .env.example .env" : "copy .env.example .env";
    const onCopy = () => {
        copyToClipboard(command).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        });
    };
    return (
        <div className="setup">
            <strong className="setup-title">{t.setupTitle}</strong>
            <p className="setup-intro">{t.setupIntro}</p>
            <ol className="setup-steps">
                <li>
                    {t.setupStep1}
                    <div className="os-tabs" role="tablist">
                        <button type="button" className={`os-tab ${os === "unix" ? "active" : ""}`} onClick={() => setOs("unix")}>macOS / Linux</button>
                        <button type="button" className={`os-tab ${os === "win" ? "active" : ""}`} onClick={() => setOs("win")}>Windows</button>
                    </div>
                    <div className="term">
                        <div className="term-bar">
                            <span className="term-dots"><i /><i /><i /></span>
                            <button type="button" className="copy-btn" onClick={onCopy}>{copied ? t.copiedBtn : t.copyBtn}</button>
                        </div>
                        <pre className="term-body"><span className="term-prompt">{os === "unix" ? "$" : ">"}</span> {command}</pre>
                    </div>
                </li>
                <li>{t.setupStep2}</li>
                <li>{t.setupStep3}</li>
                <li>{t.setupStep4}</li>
            </ol>
            <p className="setup-note">⚠ {t.setupNote}</p>
        </div>
    );
}

function EmptyState({ t }: { t: Strings }) {
    return (
        <div className="placeholder">
            <svg width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <path d="M24 8 40 16v16L24 40 8 32V16L24 8Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M8 18.5 24 26.5 40 18.5M24 26.5V40" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
            <strong>{t.emptyTitle}</strong>
            <span>{t.emptyBody}</span>
        </div>
    );
}

/**
 * The card's title: the order's own reference first — `order_ref`, unique, the one the shop knows the
 * package by — then the free `external_ref`, which may repeat; with neither, the tracking number alone.
 */
function ShipmentHeading({ data, t }: { data: TrackingData; t: Strings }) {
    const tracking = <span className="id-tag" title={t.idTrackingTitle}>{t.idTracking}</span>;
    const reference = data.order_ref
        ? { value: data.order_ref, label: t.idOrderRef, title: t.idOrderRefTitle }
        : data.external_ref ? { value: data.external_ref, label: t.idRef, title: t.idRefTitle } : null;
    if (!reference) return <div><h2>{data.tracking_number} {tracking}</h2></div>;
    return (
        <div>
            <h2>{reference.value} <span className="id-tag" title={reference.title}>{reference.label}</span></h2>
            {data.tracking_number && <div className="ship-tn">{data.tracking_number} {tracking}</div>}
        </div>
    );
}

function ShipmentCard({ data, isDemo, t, formatDate }: {
    data: TrackingData; isDemo: boolean; t: Strings;
    formatDate: (iso: string | null) => string | null;
}) {
    return (
        <>
            <div className="ship-head">
                <ShipmentHeading data={data} t={t} />
                {isDemo && <span className="demo-tag">{t.demoTag}</span>}
                <span className="chip" style={{ background: STATUS_COLORS.shipment[data.status] ?? "var(--pending)" }}>
                    {t.shipment[data.status] ?? data.status}
                </span>
            </div>
            <dl className="meta">
                <div><dt>{t.service}</dt><dd>{t.serviceType[data.service_type] ?? data.service_type}</dd></div>
                <div><dt>{t.priority}</dt><dd>{t.priorityType[data.priority] ?? data.priority}</dd></div>
                <div><dt>{t.created}</dt><dd>{formatDate(data.created_at)}</dd></div>
                <div><dt>{t.updated}</dt><dd>{formatDate(data.updated_at)}</dd></div>
            </dl>
            <ul className="timeline">
                {data.stops.map((stop, index) => (
                    <li key={index} className={`stop ${stop.status}`}>
                        <span className="dot" />
                        <div className="stop-row">
                            <span className="stop-type">{t.stopType[stop.type] ?? stop.type}</span>
                            <span className="stop-status" style={{ background: STATUS_COLORS.stop[stop.status] ?? "var(--pending)" }}>
                                {t.stop[stop.status] ?? stop.status}
                            </span>
                        </div>
                        <div className="stop-addr">{stop.address_text}</div>
                        {stop.completed_at && <div className="stop-when">{formatDate(stop.completed_at)}</div>}
                        {stop.window_start && (
                            <div className="stop-when">{t.window}: {formatDate(stop.window_start)} – {formatDate(stop.window_end)}</div>
                        )}
                        {stop.failure_reason && (
                            <div className="stop-fail">{t.reason}: {t.failureReason[stop.failure_reason] ?? stop.failure_reason}</div>
                        )}
                    </li>
                ))}
            </ul>
        </>
    );
}

function authMessage(t: Strings, problem: Problem | null): string {
    const detail = (problem?.detail || "").toLowerCase();
    if (detail.includes("revoked")) return t.authRevoked;
    if (detail.includes("key has expired")) return t.authExpired;
    if (detail.includes("timestamp")) return t.authTimestamp;
    if (detail.includes("signature")) return t.authSignature;
    return t.authBody;
}

function ErrorCard({ status, problem, t }: { status: number; problem: Problem | null; t: Strings }) {
    const notFound = status === 404;
    const title = notFound ? t.notFoundTitle : `${t.errorTitle} ${status || ""}`.trim();
    const message = status === 0
        ? t.offline
        : notFound ? t.notFoundBody
        : status === 401 ? authMessage(t, problem)
        : (problem?.detail || t.genericBody);
    return (
        <div className={`error-box ${notFound ? "notfound" : ""}`}>
            <div className="icon">{notFound ? "?" : "!"}</div>
            <h3>{title}</h3>
            <p>{message}</p>
            {problem?.request_id && <div className="rid">request_id: {problem.request_id}</div>}
        </div>
    );
}

const SAMPLE_200 = `{
  "data": {
    "tracking_number": "TP-20260730-DEMO01",
    "order_ref": null,
    "external_ref": "TP001",
    "status": "in_transit",
    "service_type": "door_to_door",
    "priority": "high",
    "created_at": "2026-07-29T14:05:00+00:00",
    "updated_at": "2026-07-30T15:42:00+00:00",
    "stops": [
      {
        "type": "pickup",
        "address_text": "Barrio Escalante, San José",
        "status": "completed",
        "completed_at": "2026-07-30T14:10:00+00:00",
        "failure_reason": null,
        "window_start": null,
        "window_end": null
      },
      {
        "type": "dropoff",
        "address_text": "Ciudad Quesada, San Carlos",
        "status": "pending",
        "completed_at": null,
        "failure_reason": null,
        "window_start": "2026-07-30T19:00:00+00:00",
        "window_end": "2026-07-30T22:00:00+00:00"
      }
    ]
  },
  "meta": { "request_id": "8a813995-ee5d-4e14-bcbf-56e9efe31e01" }
}`;

const SAMPLE_404 = `{
  "type": "https://api.tupaquete.net/errors/not_found",
  "status": 404,
  "title": "Not Found",
  "detail": "Shipment not found",
  "instance": "/v1/track/XYZ-999",
  "request_id": "0b3b1845-8429-43aa-84f7-dc9eac224c1f"
}`;

const SAMPLE_401 = `{
  "type": "https://api.tupaquete.net/errors/unauthorized",
  "status": 401,
  "title": "Unauthorized",
  "detail": "Invalid request signature",
  "instance": "/v1/track/TP001",
  "request_id": "f793418b-c42f-4d0e-a9dc-d3828f9f2942"
}`;

function ApiCatalog({ t, lang, section }: { t: Strings; lang: Lang; section: "auth" | "endpoints" }) {
    return (
        <div>
            {section === "auth" && (
            <section className="card api-block">
                <h3 className="sec">{t.authTitle}</h3>
                <p className="api-lead">{t.authLead}</p>
                <pre>{"METHOD \\n PATH+QUERY \\n TIMESTAMP_MS \\n SHA256_HEX(BODY)"}</pre>
                <table>
                    <thead><tr><th>Header</th><th>{t.thValue}</th></tr></thead>
                    <tbody>
                        <tr><td><code>x-tp-key-id</code></td><td>{t.hdrKeyId}</td></tr>
                        <tr><td><code>x-tp-timestamp</code></td><td>{t.hdrTimestamp}</td></tr>
                        <tr><td><code>x-tp-signature</code></td><td>{t.hdrSignature}</td></tr>
                    </tbody>
                </table>
            </section>
            )}

            {section === "auth" && (
            <>
                {ACTOR === "courier" ? (
                <section className="card api-block">
                    <h3 className="sec">{t.guideCourierTitle}</h3>
                    <p className="api-lead">{t.guideCourierText1}</p>
                    <p className="api-lead">{t.guideCourierText2}</p>
                </section>
                ) : (
                <section className="card api-block">
                    <h3 className="sec">{t.guideMerchantTitle}</h3>
                    <p className="api-lead">{t.guideMerchantText1}</p>
                    <p className="api-lead">{t.guideMerchantText2}</p>
                </section>
                )}
                <section className="card api-block">
                    <h3 className="sec">{t.credScopesTitle}</h3>
                    <p className="api-lead">{t.credScopesLead}</p>
                    <table>
                        <thead><tr><th></th><th>{t.thRead}</th><th>{t.thWrite}</th></tr></thead>
                        <tbody>
                            <tr><td>{t.credScopeShipments}</td><td><code>shipments:read</code></td><td><code>shipments:write</code></td></tr>
                            <tr><td>{t.credScopeCustomers}</td><td><code>customers:read</code></td><td><code>customers:write</code></td></tr>
                        </tbody>
                    </table>
                    <p className="api-lead">{t.credRule2}</p>
                </section>
            </>
            )}

            {section === "endpoints" && (
            <section className="card api-block">
                <h3 className="sec">{t.catalogTitle}</h3>
                <p className="api-lead">{t.catalogLead}</p>

                <details className="endpoint" open>
                <summary className="endpoint-row">
                    <span className="method">GET</span>
                    <code>{"/v1/track/{identifier}"}</code>
                    <span className="endpoint-name">{t.trackApiName}</span>
                </summary>
                <div className="endpoint-body">
                <p className="api-lead" style={{ marginTop: 0 }}>{t.trackApiDesc}</p>

                <h4>{t.paramsTitle}</h4>
                <table>
                    <thead><tr><th>{t.thParam}</th><th>{t.thWhere}</th><th>{t.thType}</th><th>{t.thDesc}</th></tr></thead>
                    <tbody>
                        <tr>
                            <td><code>identifier</code></td>
                            <td>path</td>
                            <td>string · {t.required}</td>
                            <td>{t.paramIdentifier}</td>
                        </tr>
                    </tbody>
                </table>

                <h4>{t.responsesTitle}</h4>
                <details>
                    <summary><span className="status-badge" style={{ background: "var(--success)" }}>200</span> {t.resp200}</summary>
                    <div><pre>{SAMPLE_200}</pre></div>
                </details>
                <details>
                    <summary><span className="status-badge" style={{ background: "var(--pending)" }}>404</span> {t.resp404}</summary>
                    <div><pre>{SAMPLE_404}</pre></div>
                </details>
                <details>
                    <summary><span className="status-badge" style={{ background: "var(--error)" }}>401</span> {t.resp401}</summary>
                    <div><pre>{SAMPLE_401}</pre><p className="api-lead">{t.auth401Variants}</p></div>
                </details>
                <details>
                    <summary><span className="status-badge" style={{ background: "var(--error)" }}>429</span> {t.resp429}</summary>
                    <div><p className="api-lead" style={{ margin: 0 }}>{t.rateLimitText}</p></div>
                </details>

                <p className="scalar-link">
                    <a href="https://api.tupaquete.net/v1/docs" target="_blank" rel="noopener noreferrer">{t.scalarLink}</a>
                </p>
                </div>
                </details>
                <CustomersCatalog lang={lang} labels={t} />
                <RoutesCatalog lang={lang} labels={t} />
                <ShipmentsCatalog lang={lang} labels={t} />
                <RouteBuildCatalog lang={lang} labels={t} />
                {/* Future endpoints: add one <details className="endpoint"> per operation. */}
            </section>
            )}
        </div>
    );
}

function Logo() {
    return (
        <svg className="logo" width="38" height="38" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <rect width="64" height="64" rx="16" fill="#0f172a" />
            <defs>
                <linearGradient id="lfN" x1="8" y1="22" x2="28" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#0077aa" /><stop offset="100%" stopColor="#003d5c" /></linearGradient>
                <linearGradient id="rfN" x1="56" y1="22" x2="36" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#00b8ee" /><stop offset="100%" stopColor="#0088bb" /></linearGradient>
                <linearGradient id="tfN" x1="32" y1="14" x2="32" y2="28" gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#5af5c8" /><stop offset="100%" stopColor="#3cc89e" /></linearGradient>
            </defs>
            <path d="M32 28 L8 23 V46 L32 51 Z" fill="url(#lfN)" />
            <path d="M32 28 L56 23 V46 L32 51 Z" fill="url(#rfN)" />
            <path d="M32 18 L56 23 L32 28 L8 23 Z" fill="url(#tfN)" opacity="0.92" />
            <path d="M32 28 V51" stroke="#002b5c" strokeWidth="2" strokeLinecap="round" />
            <path d="M32 28 L56 23" stroke="#002b5c" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
            <path d="M32 28 L8 23" stroke="#002b5c" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
            <path d="M20 20.5 L44 25.5 L44 31" stroke="#002b5c" strokeWidth="2.5" strokeLinecap="square" fill="none" opacity="0.5" />
        </svg>
    );
}

function SunIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="4.2" />
            <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19" />
        </svg>
    );
}

function MoonIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />
        </svg>
    );
}
