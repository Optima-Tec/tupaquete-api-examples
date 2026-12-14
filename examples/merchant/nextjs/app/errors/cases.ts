// "Errores y límites": what the API answers when things do not go as expected, what it means
// and what an integration should do. Every case shows a real answer of the API; the ones
// marked live ("Probar") run for real with the server's key — ordinary requests with a value
// the API refuses, which it rejects before writing anything. The rest are documented: a person
// can reproduce the key cases in their own .env, as the case says.
// Copied from the static viewer (examples/shared/viewer-template.html, ERR_CASES).

import type { Actor } from "../directory/types";
import type { ErrorCase, ErrorFamily } from "./types";

const ERR_TYPE = "https://api.tupaquete.net/errors/";
const ZERO_ID = "00000000-0000-4000-8000-000000000000";
const REQUEST_ID = "3f9d2c1e-8b7a-4c6d-9e0f-1a2b3c4d5e6f";

// A problem+json answer and a 422 with one field error, as the API gives them.
const problem = (code: string, status: number, title: string, detail: string, instance: string, extra: Record<string, unknown> = {}) =>
    ({ ...extra, type: ERR_TYPE + code, status, title, detail, instance, request_id: REQUEST_ID });
const invalid = (field: string, message: string, instance: string, code = "validation-error") =>
    ({ type: ERR_TYPE + code, status: 422, title: "Validation Error", detail: "Request validation failed", instance, request_id: REQUEST_ID, errors: [{ field, message }] });

/** The order the families are shown in. */
export const ERR_FAMILY_ORDER: readonly ErrorFamily[] = ["auth", "perms", "isolation", "validation", "conflicts", "limits", "server"];

// Each case: its family, the status it answers, the actors it applies to, a real answer,
// optionally headers, optionally a live request, and its texts [title, meaning, what to do, how to see it].
export const ERR_CASES: readonly ErrorCase[] = [
    // Autenticación
    { id: "auth-secret", family: "auth", status: 401, kind: "doc", path: "GET /v1/customers",
      example: problem("unauthorized", 401, "Unauthorized", "Invalid request signature", "/v1/customers"),
      text: {
          es: ["Secreto equivocado", "La firma no corresponde con la llave: el secreto de tu configuración no es el de esta llave.", "No reintentes igual. Revisa el secreto; si rotaste la llave, pega el nuevo y reinicia.", "Cambia una letra de TP_SIGNING_SECRET en tu .env y reinicia el servidor: todas las pantallas mostrarán este error."],
          pt: ["Segredo errado", "A assinatura não corresponde à chave: o segredo da sua configuração não é o desta chave.", "Não tente de novo igual. Revise o segredo; se você rotacionou a chave, cole o novo e reinicie.", "Troque uma letra de TP_SIGNING_SECRET no seu .env e reinicie o servidor: todas as telas mostrarão este erro."],
          en: ["Wrong secret", "The signature does not match the key: the secret in your configuration is not this key's.", "Do not retry as is. Check the secret; if you rotated the key, paste the new one and restart.", "Change one letter of TP_SIGNING_SECRET in your .env and restart the server: every screen will show this error."],
      } },
    { id: "auth-bytes", family: "auth", status: 401, kind: "doc", path: "GET /v1/customers?q=ana",
      example: problem("unauthorized", 401, "Unauthorized", "Invalid request signature", "/v1/customers"),
      text: {
          es: ["Firmaste algo distinto de lo que enviaste", "La firma se calcula sobre el método, la ruta con su query, la hora y el cuerpo exactos. Si tu código reordena los parámetros o vuelve a serializar el JSON después de firmar, la firma deja de coincidir.", "Firma exactamente los bytes que envías: la misma query en el mismo orden y el mismo cuerpo, sin tocarlos después."],
          pt: ["Você assinou algo diferente do que enviou", "A assinatura é calculada sobre o método, a rota com a query, a hora e o corpo exatos. Se o seu código reordena os parâmetros ou serializa o JSON de novo depois de assinar, a assinatura deixa de bater.", "Assine exatamente os bytes que envia: a mesma query na mesma ordem e o mesmo corpo, sem mexer depois."],
          en: ["You signed something other than what you sent", "The signature covers the exact method, path with its query, time and body. If your code reorders the parameters or serialises the JSON again after signing, the signature no longer matches.", "Sign exactly the bytes you send: the same query in the same order and the same body, untouched afterwards."],
      } },
    { id: "auth-clock", family: "auth", status: 401, kind: "doc", path: "GET /v1/customers",
      example: problem("unauthorized", 401, "Unauthorized", "Request timestamp expired (5-minute window)", "/v1/customers"),
      text: {
          es: ["Reloj desfasado", "La hora con que se firmó está a más de 5 minutos de la hora del API.", "Sincroniza el reloj de tu servidor (NTP) y vuelve a intentar."],
          pt: ["Relógio defasado", "A hora da assinatura está a mais de 5 minutos da hora da API.", "Sincronize o relógio do seu servidor (NTP) e tente de novo."],
          en: ["Clock skew", "The time the request was signed with is more than 5 minutes off the API's.", "Sync your server's clock (NTP) and try again."],
      } },
    { id: "auth-missing", family: "auth", status: 401, kind: "doc", path: "GET /v1/customers",
      example: problem("unauthorized", 401, "Unauthorized", "Missing or invalid authentication credentials", "/v1/customers"),
      text: {
          es: ["Llave desconocida o sin firma", "Falta alguno de los tres encabezados (x-tp-key-id, x-tp-timestamp, x-tp-signature) o el key id no existe.", "Revisa TP_KEY_ID y que cada llamada lleve los tres encabezados.", "Cambia TP_KEY_ID en tu .env y reinicia el servidor."],
          pt: ["Chave desconhecida ou sem assinatura", "Falta algum dos três cabeçalhos (x-tp-key-id, x-tp-timestamp, x-tp-signature) ou o key id não existe.", "Revise TP_KEY_ID e que cada chamada leve os três cabeçalhos.", "Troque TP_KEY_ID no seu .env e reinicie o servidor."],
          en: ["Unknown key, or no signature", "One of the three headers (x-tp-key-id, x-tp-timestamp, x-tp-signature) is missing, or the key id does not exist.", "Check TP_KEY_ID and that every call carries the three headers.", "Change TP_KEY_ID in your .env and restart the server."],
      } },
    { id: "auth-revoked", family: "auth", status: 401, kind: "doc", path: "GET /v1/customers",
      example: problem("unauthorized", 401, "Unauthorized", "API key has been revoked", "/v1/customers"),
      text: {
          es: ["Llave revocada", "La llave se revocó en el panel y ya no sirve.", "Crea o pide una llave nueva y actualiza tu configuración. No reintentes."],
          pt: ["Chave revogada", "A chave foi revogada no painel e não serve mais.", "Crie ou peça uma chave nova e atualize sua configuração. Não tente de novo."],
          en: ["Revoked key", "The key was revoked in the panel and no longer works.", "Create or ask for a new key and update your configuration. Do not retry."],
      } },
    { id: "auth-expired", family: "auth", status: 401, kind: "doc", path: "GET /v1/customers",
      example: problem("unauthorized", 401, "Unauthorized", "API key has expired", "/v1/customers"),
      text: {
          es: ["Llave vencida", "La llave llegó a su fecha de vencimiento.", "Rota la llave en el panel y actualiza tu configuración."],
          pt: ["Chave vencida", "A chave chegou à data de vencimento.", "Rotacione a chave no painel e atualize sua configuração."],
          en: ["Expired key", "The key reached its expiry date.", "Rotate the key in the panel and update your configuration."],
      } },
    // Permisos
    { id: "perm-courier", family: "perms", status: 403, kind: "doc", path: "GET /v1/routes",
      example: problem("courier_key_required", 403, "Forbidden", "This endpoint requires a courier key; merchant keys cannot use it", "/v1/routes"),
      text: {
          es: ["Endpoint del courier con llave de comercio", "Rutas y conductores son del courier: una llave de comercio recibe courier_key_required, sin importar sus permisos.", "Esa función no es para un comercio; sigue tus envíos con el rastreo."],
          pt: ["Endpoint do courier com chave de comerciante", "Rotas e motoristas são do courier: uma chave de comerciante recebe courier_key_required, independentemente das permissões.", "Essa função não é para um comerciante; acompanhe suas remessas pelo rastreamento."],
          en: ["Courier endpoint with a merchant key", "Routes and drivers belong to the courier: a merchant key gets courier_key_required whatever its scopes.", "That function is not for a merchant; follow your shipments through tracking."],
      } },
    { id: "perm-merchant", family: "perms", status: 403, kind: "doc", path: "GET /v1/branches",
      example: problem("merchant_key_required", 403, "Forbidden", "This endpoint requires a merchant key; a courier key's shipments use the key's own branch", "/v1/branches"),
      text: {
          es: ["Endpoint de comercio con llave de courier", "La lista de sucursales es para que un comercio elija; una llave de courier ya trae su sucursal.", "Con llave de courier no la necesitas: tus envíos usan la sucursal de la llave."],
          pt: ["Endpoint de comerciante com chave de courier", "A lista de filiais é para o comerciante escolher; uma chave de courier já traz a sua filial.", "Com chave de courier você não precisa dela: suas remessas usam a filial da chave."],
          en: ["Merchant endpoint with a courier key", "The branch list is for a merchant to choose from; a courier key already carries its branch.", "With a courier key you do not need it: your shipments use the key's branch."],
      } },
    { id: "perm-scope", family: "perms", status: 403, kind: "doc", path: "POST /v1/customers",
      example: problem("forbidden", 403, "Forbidden", "API key lacks required scope", "/v1/customers"),
      text: {
          es: ["Falta el permiso", "La llave no trae el permiso que pide ese endpoint (por ejemplo customers:write para crear fichas).", "Los permisos se fijan al emitir la llave: pide una nueva con ese permiso."],
          pt: ["Falta a permissão", "A chave não tem a permissão que o endpoint exige (por exemplo customers:write para criar fichas).", "As permissões são fixadas ao emitir a chave: peça uma nova com essa permissão."],
          en: ["Missing scope", "The key does not carry the scope that endpoint needs (for example customers:write to create records).", "Scopes are fixed when the key is issued: ask for a new one with that scope."],
      } },
    { id: "perm-plan", family: "perms", status: 403, kind: "doc", path: "GET /v1/customers",
      example: problem("plan_required", 403, "Plan Required", "API access requires a plan with api_access enabled", "/v1/customers"),
      text: {
          es: ["Plan sin acceso al API", "El plan del courier no incluye el acceso al API.", "Es un tema comercial, no técnico: habla con tu courier o con TuPaquete."],
          pt: ["Plano sem acesso à API", "O plano do courier não inclui acesso à API.", "É um tema comercial, não técnico: fale com seu courier ou com a TuPaquete."],
          en: ["Plan without API access", "The courier's plan does not include API access.", "It is a commercial matter, not a technical one: talk to your courier or to TuPaquete."],
      } },
    // Aislamiento
    { id: "iso-track", family: "isolation", status: 404, kind: "live", path: "GET /v1/track/NO-EXISTE-0000",
      live: { url: "/api/track?ref=NO-EXISTE-0000" },
      example: problem("not_found", 404, "Not Found", "Shipment not found", "/v1/track/NO-EXISTE-0000"),
      text: {
          es: ["Un envío que no existe, o que no es tuyo", "La respuesta es la misma en los dos casos: el API nunca confirma que algo ajeno exista.", "Trátalo como «no existe» y revisa la referencia."],
          pt: ["Uma remessa que não existe, ou que não é sua", "A resposta é a mesma nos dois casos: a API nunca confirma que algo alheio existe.", "Trate como “não existe” e revise a referência."],
          en: ["A shipment that does not exist, or is not yours", "The answer is the same either way: the API never confirms that someone else's record exists.", "Treat it as “does not exist” and check the reference."],
      } },
    { id: "iso-customer", family: "isolation", status: 404, kind: "live", path: `GET /v1/customers/${ZERO_ID}`,
      live: { url: `/api/customers/${ZERO_ID}` },
      example: problem("not_found", 404, "Not Found", "Customer not found", `/v1/customers/${ZERO_ID}`),
      text: {
          es: ["Una ficha que no existe, o de otro directorio", "Un comercio no ve las fichas de otro comercio; la respuesta es la misma que si no existiera.", "Trátalo como «no existe»; usa los ids que te devolvió el API."],
          pt: ["Uma ficha que não existe, ou de outro diretório", "Um comerciante não vê as fichas de outro; a resposta é a mesma que se não existisse.", "Trate como “não existe”; use os ids que a API devolveu."],
          en: ["A record that does not exist, or belongs to another directory", "A merchant never sees another merchant's records; the answer is the same as if it did not exist.", "Treat it as “does not exist”; use the ids the API gave you."],
      } },
    { id: "iso-label", family: "isolation", status: 404, kind: "live", path: "GET /v1/shipments/TP-20000101-ZZZZZZ/label",
      live: { url: "/api/shipments/TP-20000101-ZZZZZZ/label" },
      example: problem("not_found", 404, "Not Found", "Shipment not found", "/v1/shipments/TP-20000101-ZZZZZZ/label"),
      text: {
          es: ["El recibo de un envío que no es tuyo", "Un comercio no ve los envíos de otro, ni un courier los de otra sucursal; la respuesta es la misma que si no existiera.", "Busca el número de guía con GET /v1/shipments?q=<tu order_ref>."],
          pt: ["O recibo de uma remessa que não é sua", "Um comerciante não vê as remessas de outro, nem um courier as de outra filial; a resposta é a mesma que se não existisse.", "Busque o número de rastreio com GET /v1/shipments?q=<seu order_ref>."],
          en: ["The receipt of a shipment that is not yours", "A merchant never sees another's shipments, nor a courier another branch's; the answer is the same as if it did not exist.", "Find the tracking number with GET /v1/shipments?q=<your order_ref>."],
      } },
    { id: "iso-route", family: "isolation", status: 404, kind: "live", actors: ["courier"], path: `GET /v1/routes/${ZERO_ID}`,
      live: { url: `/api/routes/${ZERO_ID}` },
      example: problem("not_found", 404, "Not Found", "Route not found", `/v1/routes/${ZERO_ID}`),
      text: {
          es: ["Una ruta que no existe, o de otro courier", "Igual que las fichas: nunca se confirma algo ajeno.", "Revisa el id; los válidos salen de GET /v1/routes."],
          pt: ["Uma rota que não existe, ou de outro courier", "Igual às fichas: nunca se confirma algo alheio.", "Revise o id; os válidos vêm de GET /v1/routes."],
          en: ["A route that does not exist, or belongs to another courier", "As with records: nothing of someone else's is ever confirmed.", "Check the id; the valid ones come from GET /v1/routes."],
      } },
    // Datos inválidos
    { id: "val-limit", family: "validation", status: 422, kind: "live", path: "GET /v1/customers?limit=500",
      live: { url: "/api/customers?limit=500" },
      example: invalid("limit", "Too big: expected number to be <=100", "/v1/customers"),
      text: {
          es: ["Página demasiado grande", "limit va de 1 a 100.", "Pide páginas de hasta 100 y sigue el next_cursor."],
          pt: ["Página grande demais", "limit vai de 1 a 100.", "Peça páginas de até 100 e siga o next_cursor."],
          en: ["Page too large", "limit goes from 1 to 100.", "Ask for pages of up to 100 and follow next_cursor."],
      } },
    { id: "val-qphone", family: "validation", status: 422, kind: "live", path: "GET /v1/customers?q=ana&phone=+50688881234",
      live: { url: "/api/customers?q=ana&phone=%2B50688881234" },
      example: invalid("phone", "Use either q or phone, not both", "/v1/customers"),
      text: {
          es: ["Buscar por texto y por teléfono a la vez", "q es una búsqueda parcial y phone una exacta: se usa una u otra.", "Manda solo una de las dos."],
          pt: ["Buscar por texto e por telefone ao mesmo tempo", "q é uma busca parcial e phone uma exata: usa-se uma ou outra.", "Envie só uma das duas."],
          en: ["Searching by text and by phone at once", "q is a partial search and phone an exact one: use one or the other.", "Send only one of them."],
      } },
    { id: "val-phone", family: "validation", status: 422, kind: "live", path: "POST /v1/customers",
      live: { url: "/api/customers", method: "POST", body: { name: "Prueba de formato", phone: "88881234" } },
      example: invalid("phone", "phone is required: E.164 with the plus sign, e.g. +50688887777", "/v1/customers"),
      text: {
          es: ["Teléfono sin formato internacional", "El API no supone ningún país: el teléfono va en E.164, con el + y el código de país.", "Convierte en tu sistema lo que escribe el usuario (8888 1234 → +50688881234)."],
          pt: ["Telefone sem formato internacional", "A API não supõe nenhum país: o telefone vai em E.164, com o + e o código do país.", "Converta no seu sistema o que o usuário digita (8888 1234 → +50688881234)."],
          en: ["Phone without international format", "The API assumes no country: the phone goes in E.164, with the + and the country code.", "Convert what the user types on your side (8888 1234 → +50688881234)."],
      } },
    { id: "val-point", family: "validation", status: 422, kind: "live", path: `POST /v1/customers/${ZERO_ID}/addresses`,
      live: { url: `/api/customers/${ZERO_ID}/addresses`, method: "POST", body: { address_text: "Casa de prueba", location: { lat: 0, lng: 0 } } },
      example: invalid("location", "location (0,0) is not a point — send an approximate point; the courier can correct the exact point at delivery", `/v1/customers/${ZERO_ID}/addresses`),
      text: {
          es: ["Dirección sin un punto real", "El API no geocodifica: la dirección necesita sus coordenadas, y (0, 0) no es un punto.", "Toma el punto de un mapa o de tu geocodificador antes de enviar."],
          pt: ["Endereço sem um ponto real", "A API não geocodifica: o endereço precisa das coordenadas, e (0, 0) não é um ponto.", "Pegue o ponto de um mapa ou do seu geocodificador antes de enviar."],
          en: ["Address without a real point", "The API does not geocode: an address needs its coordinates, and (0, 0) is not a point.", "Take the point from a map or your own geocoder before sending."],
      } },
    { id: "val-status", family: "validation", status: 422, kind: "live", actors: ["courier"], path: "GET /v1/routes?status=foo",
      live: { url: "/api/routes?status=foo" },
      example: invalid("status", "One or more of assigned, active, completed, cancelled, comma-separated", "/v1/routes"),
      text: {
          es: ["Estado de ruta inválido", "status acepta assigned, active, completed y cancelled, separados por comas.", "Usa solo esos valores."],
          pt: ["Status de rota inválido", "status aceita assigned, active, completed e cancelled, separados por vírgulas.", "Use só esses valores."],
          en: ["Invalid route status", "status takes assigned, active, completed and cancelled, comma-separated.", "Use only those values."],
      } },
    { id: "val-date", family: "validation", status: 422, kind: "live", actors: ["courier"], path: "GET /v1/routes?created_from=2026-09-01T00:00:00",
      live: { url: "/api/routes?created_from=2026-09-01T00:00:00" },
      example: invalid("created_from", "Invalid ISO datetime", "/v1/routes"),
      text: {
          es: ["Fecha sin zona horaria", "created_from y created_to son instantes: llevan zona horaria (Z o -06:00).", "Envía 2026-09-01T00:00:00-06:00, no la fecha sola."],
          pt: ["Data sem fuso horário", "created_from e created_to são instantes: levam fuso horário (Z ou -06:00).", "Envie 2026-09-01T00:00:00-06:00, não a data sozinha."],
          en: ["Date without a time zone", "created_from and created_to are instants: they carry an offset (Z or -06:00).", "Send 2026-09-01T00:00:00-06:00, not a bare date."],
      } },
    { id: "val-cursor", family: "validation", status: 422, kind: "live", actors: ["courier"], path: "GET /v1/routes?status=completed&cursor=…",
      live: "cursor",
      example: invalid("cursor", "Cursor was issued under other filters — start again from the first page", "/v1/routes", "validation_error"),
      text: {
          es: ["Cursor usado con otros filtros", "Un cursor solo sirve con los filtros con que se emitió.", "Si cambias un filtro, empieza desde la primera página."],
          pt: ["Cursor usado com outros filtros", "Um cursor só funciona com os filtros com que foi emitido.", "Se mudar um filtro, comece da primeira página."],
          en: ["Cursor used under other filters", "A cursor only works under the filters it was issued with.", "If you change a filter, start again from the first page."],
      } },
    { id: "val-merchant-id", family: "validation", status: 422, kind: "doc", actors: ["merchant"], path: "POST /v1/customers",
      example: invalid("merchant_id", "A merchant key may not send merchant_id", "/v1/customers", "validation_error"),
      text: {
          es: ["Un comercio que manda merchant_id", "El comercio de una ficha sale de la llave, nunca del cuerpo.", "No lo envíes con llave de comercio."],
          pt: ["Um comerciante que envia merchant_id", "O comerciante de uma ficha vem da chave, nunca do corpo.", "Não envie com chave de comerciante."],
          en: ["A merchant sending merchant_id", "A record's merchant comes from the key, never from the body.", "Do not send it with a merchant key."],
      } },
    { id: "val-driver-branch", family: "validation", status: 422, kind: "doc", actors: ["courier"], path: "POST /v1/routes",
      example: { ...problem("driver_not_found", 422, "Validation Error", "No driver of this key's branch has that id — see GET /v1/drivers", "/v1/routes"), errors: [{ field: "driver_id", message: "Not a driver of this key's branch" }] },
      text: {
          es: ["Un conductor que no es de tu sucursal", "Una ruta solo acepta conductores de la sucursal de tu llave, que son los que trae GET /v1/drivers. Un id de otra sucursal responde igual que uno que no existe.", "Usa los ids de GET /v1/drivers."],
          pt: ["Um motorista que não é da sua filial", "Uma rota só aceita motoristas da filial da sua chave, que são os que GET /v1/drivers traz. Um id de outra filial responde igual a um que não existe.", "Use os ids de GET /v1/drivers."],
          en: ["A driver that is not your branch's", "A route only takes drivers of your key's branch — the ones GET /v1/drivers lists. An id of another branch answers like one that does not exist.", "Use the ids from GET /v1/drivers."],
      } },
    { id: "val-stops-unavailable", family: "validation", status: 422, kind: "doc", actors: ["courier"], path: "POST /v1/routes",
      example: { ...problem("stops_unavailable", 422, "Validation Error", "Some stops cannot be routed now — list the available stops again", "/v1/routes"), errors: [{ field: "stops[1]", message: "Not available: on another live route, of another branch, with nothing waiting, or awaiting its location" }] },
      text: {
          es: ["Una parada que ya no está disponible", "Cada parada va nombrada por su posición en errors: otra ruta la tiene, ya no espera nada o no es de tu sucursal.", "Vuelve a pedir GET /v1/routes/available-stops y arma la ruta con esas."],
          pt: ["Uma parada que não está mais disponível", "Cada parada vem nomeada pela posição em errors: outra rota a tem, nada espera mais ali ou não é da sua filial.", "Peça de novo GET /v1/routes/available-stops e monte a rota com essas."],
          en: ["A stop that is no longer available", "Each stop is named by its position in errors: another route holds it, nothing waits there any more, or it is not your branch's.", "Ask GET /v1/routes/available-stops again and build the route from those."],
      } },
    { id: "val-stops-unlocated", family: "validation", status: 422, kind: "doc", actors: ["courier"], path: "POST /v1/routes",
      example: { ...problem("stops_unlocated", 422, "Validation Error", "Some stops have no map location — set their point before routing them", "/v1/routes"), errors: [{ field: "stops[1]", message: "No map location: the stop has no point to drive to — set one in the admin, or ask the person for it" }] },
      text: {
          es: ["Una parada sin ubicación en el mapa", "La lista de paradas disponibles nunca ofrece una sin punto, así que es una parada que nombraste desde otro lado. Cada una va nombrada por su posición en errors.", "Corrige su ubicación desde el admin con un punto aproximado (el mensajero podrá ajustar el punto exacto al entregar) y vuelve a armar la ruta."],
          pt: ["Uma parada sem localização no mapa", "A lista de paradas disponíveis nunca oferece uma sem ponto, então é uma parada que você nomeou de outro lugar. Cada uma vem nomeada pela posição em errors.", "Corrija a localização no admin com um ponto aproximado (o entregador poderá ajustar o ponto exato na entrega) e monte a rota de novo."],
          en: ["A stop with no map location", "The available-stops list never offers one without a point, so it is a stop you named from elsewhere. Each is named by its position in errors.", "Correct its location in the admin with an approximate point (the courier can adjust the exact point at delivery) and build the route again."],
      } },
    { id: "val-edit-settled", family: "validation", status: 422, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/stops",
      example: problem("cannot_list_settled_stops", 422, "Validation Error", "stops lists only the stops still to visit — a stop completed, failed or cancelled keeps its place, and the return to the branch belongs to the end", "/v1/routes/5d0f3a1e-8b2c-4e7d-9a61-3c4b5d6e7f80/stops"),
      text: {
          es: ["Mandar en stops una parada ya hecha", "stops lleva solo las paradas que faltan por visitar. Una completada o fallida conserva su lugar y el regreso a la sucursal es parte del fin. También pasa si el conductor completó una parada después de que leíste la ruta.", "Vuelve a leer la ruta y manda solo las paradas pendientes."],
          pt: ["Enviar em stops uma parada já feita", "stops leva só as paradas que faltam visitar. Uma concluída ou com falha mantém o lugar e o retorno à filial faz parte do fim. Também acontece se o motorista concluiu uma parada depois da sua leitura da rota.", "Leia a rota de novo e envie só as paradas pendentes."],
          en: ["Sending a stop already done in stops", "stops carries only the stops still to visit. One completed or failed keeps its place, and the return to the branch belongs to the end. It also happens when the driver completed a stop after you read the route.", "Read the route again and send only the pending stops."],
      } },
    { id: "val-edit-empty", family: "validation", status: 422, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/stops",
      example: problem("cannot_remove_every_stop", 422, "Validation Error", "A route with nothing done keeps at least one stop — editing does not delete a route", "/v1/routes/5d0f3a1e-8b2c-4e7d-9a61-3c4b5d6e7f80/stops"),
      text: {
          es: ["Quitarle todas las paradas a una ruta sin nada hecho", "Una ruta que no ha hecho ninguna parada conserva al menos una: editar nunca borra una ruta.", "Deja al menos una parada. Si la ruta ya no tiene sentido, archívala desde el admin."],
          pt: ["Tirar todas as paradas de uma rota sem nada feito", "Uma rota que não fez nenhuma parada mantém pelo menos uma: editar nunca apaga uma rota.", "Deixe pelo menos uma parada. Se a rota não faz mais sentido, arquive-a pelo admin."],
          en: ["Removing every stop from a route with nothing done", "A route that has done no stop keeps at least one: editing never deletes a route.", "Keep at least one stop. If the route no longer makes sense, archive it from the admin."],
      } },
    { id: "val-end-forced", family: "validation", status: 201, kind: "behaviour", actors: ["courier"], path: "POST /v1/routes",
      example: { data: { id: "7e3b1c2d-4f5a-4b6c-8d9e-0f1a2b3c4d5e", status: "assigned", "…": "…",
          warnings: [{ code: "end_mode_forced", previous_end_mode: "end_at_stop", end_mode: "round_trip", pickup_stop_ids: ["9c1e4b27-5a3d-4f81-b6e2-0d7c9a4f3e12"], detail: "A stop has a pickup, so the route ends back at the branch: it was made a round_trip" }] },
        meta: { request_id: "3f9d2c1e-8b7a-4c6d-9e0f-1a2b3c4d5e6f" } },
      text: {
          es: ["Una ruta con recolección que pide otro fin", "No es un rechazo: el API la arma como ida y vuelta, porque las recolecciones vuelven a la sucursal, y lo avisa en warnings con el modo que pediste. Unas reglas el API las corrige con un aviso; otras las rechaza con un 4xx.", "Lo ideal es que tu interfaz ya ofrezca solo ida y vuelta cuando hay recolecciones, como el admin; si no, lee warnings y muéstralo."],
          pt: ["Uma rota com coleta que pede outro fim", "Não é uma recusa: a API a monta como ida e volta, porque as coletas voltam à filial, e avisa em warnings com o modo que você pediu. Algumas regras a API corrige com um aviso; outras recusa com um 4xx.", "O ideal é que a sua interface já ofereça só ida e volta quando há coletas, como o admin; se não, leia warnings e mostre o aviso."],
          en: ["A route with a pickup that asks for another end", "Not a refusal: the API makes it a round trip, because pickups come back to the branch, and says so in warnings with the mode you asked for. Some rules the API corrects with a warning; others it refuses with a 4xx.", "Ideally your interface already offers only a round trip when there are pickups, as the admin does; if not, read warnings and show it."],
      } },
    { id: "val-too-many", family: "validation", status: 422, kind: "doc", actors: ["courier"], path: "POST /v1/routes",
      example: { ...problem("too_many_stops", 422, "Validation Error", "A route has at most 25 stops — the optimizer plans it in one request; split it", "/v1/routes"), errors: [{ field: "stops", message: "26 stops sent, at most 25" }] },
      text: {
          es: ["Más de 25 paradas", "El optimizador planifica la ruta en una sola consulta, y acepta hasta 25 puntos: una ruta más larga no se podría planificar.", "Divídela en dos rutas."],
          pt: ["Mais de 25 paradas", "O otimizador planeja a rota em uma única consulta, e aceita até 25 pontos: uma rota maior não poderia ser planejada.", "Divida-a em duas rotas."],
          en: ["More than 25 stops", "The optimizer plans a route in a single request, with at most 25 points: a longer route could never be planned.", "Split it into two routes."],
      } },
    { id: "val-415", family: "validation", status: 415, kind: "doc", path: "POST /v1/customers",
      example: problem("unsupported_media_type", 415, "Unsupported Media Type", "Content-Type must be application/json", "/v1/customers"),
      text: {
          es: ["El cuerpo no va como JSON", "Las escrituras aceptan solo application/json.", "Envía Content-Type: application/json con un cuerpo JSON."],
          pt: ["O corpo não vai como JSON", "As gravações aceitam só application/json.", "Envie Content-Type: application/json com um corpo JSON."],
          en: ["The body is not sent as JSON", "Writes accept application/json only.", "Send Content-Type: application/json with a JSON body."],
      } },
    // Conflictos
    { id: "con-duplicate", family: "conflicts", status: 409, kind: "doc", path: "POST /v1/customers",
      example: problem("duplicate_identity", 409, "Conflict", "A customer with this phone and name already exists", "/v1/customers", { existing_id: "b44bac47-80ad-4ed6-a9c3-cc3a83dd5181" }),
      text: {
          es: ["Crear una ficha que ya existe", "El mismo nombre en el mismo teléfono ya tiene ficha; el API devuelve su id en existing_id.", "Usa ese id: por eso reintentar la creación es seguro.", "En Destinatarios, crea una ficha con el nombre y el teléfono de una que ya exista."],
          pt: ["Criar uma ficha que já existe", "O mesmo nome no mesmo telefone já tem ficha; a API devolve o id em existing_id.", "Use esse id: por isso tentar de novo a criação é seguro.", "Em Destinatários, crie uma ficha com o nome e o telefone de uma que já exista."],
          en: ["Creating a record that already exists", "The same name on the same phone already has a record; the API returns its id in existing_id.", "Use that id: it is why retrying a create is safe.", "In Customers, create a record with the name and phone of one that already exists."],
      } },
    { id: "con-default", family: "conflicts", status: 409, kind: "doc", path: "PATCH /v1/customers/{id}/addresses/{addressId}",
      example: problem("address_is_default", 409, "Conflict", "This address is the record's default, and a record with addresses always has one. Make another address the default first, or add its replacement with {\"is_default\": true}, and then switch this one off.", "/v1/customers/…/addresses/…"),
      text: {
          es: ["Desactivar la dirección predeterminada", "Una ficha con direcciones siempre tiene una predeterminada.", "Primero haz predeterminada otra, y luego desactiva esta."],
          pt: ["Desativar o endereço padrão", "Uma ficha com endereços sempre tem um padrão.", "Primeiro torne outro o padrão, e depois desative este."],
          en: ["Switching off the default address", "A record with addresses always has a default.", "Make another one the default first, then switch this one off."],
      } },
    { id: "con-address-200", family: "conflicts", status: 200, kind: "behaviour", path: "POST /v1/customers/{id}/addresses",
      example: { data: { id: "7b0bdbf8-6ae8-410d-bc6d-84d080574bcb", address_text: "Curridabat, Condominio Las Palmas", is_default: true, active: true, location: { lat: 9.9198, lng: -84.0462 } }, meta: { request_id: REQUEST_ID } },
      text: {
          es: ["Agregar una dirección que ya existe", "Si la ficha ya tiene una dirección en ese punto, el API responde 200 (no 201) con la de antes, sin cambiarle el texto.", "Nada: no se duplica, así que reintentar es seguro."],
          pt: ["Adicionar um endereço que já existe", "Se a ficha já tem um endereço nesse ponto, a API responde 200 (não 201) com o anterior, sem mudar o texto.", "Nada: não duplica, então tentar de novo é seguro."],
          en: ["Adding an address that already exists", "If the record already has an address at that point, the API answers 200 (not 201) with that one, its text unchanged.", "Nothing: it never duplicates, so retrying is safe."],
      } },
    { id: "con-order-ref", family: "conflicts", status: 409, kind: "doc", path: "POST /v1/shipments",
      example: problem("order_ref_conflict", 409, "Conflict", "A shipment was already created for this order_ref", "/v1/shipments", { tracking_number: "TP-20260925-A1B2C3" }),
      text: {
          es: ["Repetir un order_ref al crear un envío", "El mismo order_ref devuelve 409 con el envío que ya se creó, así un reintento nunca crea un segundo envío.", "Usa el tracking_number que viene en la respuesta."],
          pt: ["Repetir um order_ref ao criar uma remessa", "O mesmo order_ref devolve 409 com a remessa já criada, assim uma nova tentativa nunca cria uma segunda.", "Use o tracking_number que vem na resposta."],
          en: ["Repeating an order_ref when creating a shipment", "The same order_ref answers 409 with the shipment already created, so a retry never creates a second one.", "Use the tracking_number in the answer."],
      } },
    { id: "con-stops-taken", family: "conflicts", status: 409, kind: "doc", actors: ["courier"], path: "POST /v1/routes",
      example: problem("stops_taken", 409, "Conflict", "Another route took one of these stops, or a package there stopped waiting for a route, a moment ago — list the available stops again", "/v1/routes"),
      text: {
          es: ["Otra ruta tomó la parada un momento antes", "Entre tu lista y tu creación, otra ruta se quedó con una de las paradas. No se creó nada.", "Vuelve a pedir las paradas disponibles y crea la ruta de nuevo."],
          pt: ["Outra rota pegou a parada um instante antes", "Entre a sua lista e a sua criação, outra rota ficou com uma das paradas. Nada foi criado.", "Peça de novo as paradas disponíveis e crie a rota outra vez."],
          en: ["Another route took the stop a moment earlier", "Between your list and your create, another route took one of the stops. Nothing was created.", "Ask for the available stops again and create the route again."],
      } },
    { id: "con-route-not-assignable", family: "conflicts", status: 409, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/driver",
      example: problem("route_not_assignable", 409, "Conflict", "The route is active — only an assigned route, not yet started, can change its driver", "/v1/routes/7e3b1c2d-4f5a-4b6c-8d9e-0f1a2b3c4d5e/driver"),
      text: {
          es: ["Cambiar el conductor de una ruta que ya arrancó", "Solo una ruta asignada, que no ha arrancado, cambia de conductor. La respuesta dice en qué estado está.", "Si el conductor ya salió, la ruta es suya: no se reasigna."],
          pt: ["Trocar o motorista de uma rota que já começou", "Só uma rota atribuída, que não começou, troca de motorista. A resposta diz em que status está.", "Se o motorista já saiu, a rota é dele: não se reatribui."],
          en: ["Changing the driver of a route that has started", "Only an assigned route, not yet started, changes its driver. The answer says which status it is in.", "If the driver has left, the route is theirs: it is not reassigned."],
      } },
    { id: "con-route-changed", family: "conflicts", status: 409, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/driver",
      example: problem("route_changed", 409, "Conflict", "The route changed while its driver was being changed — nothing was written; read it and try again", "/v1/routes/7e3b1c2d-4f5a-4b6c-8d9e-0f1a2b3c4d5e/driver"),
      text: {
          es: ["La ruta cambió mientras le cambiabas el conductor", "Alguien la editó o el conductor la inició en ese mismo momento. No se guardó nada.", "Vuelve a leer la ruta (GET /v1/routes/{id}) e intenta de nuevo si sigue asignada."],
          pt: ["A rota mudou enquanto você trocava o motorista", "Alguém a editou ou o motorista a iniciou no mesmo instante. Nada foi salvo.", "Leia a rota de novo (GET /v1/routes/{id}) e tente outra vez se ela ainda estiver atribuída."],
          en: ["The route changed while you were changing its driver", "Someone edited it, or the driver started it, at that very moment. Nothing was written.", "Read the route again (GET /v1/routes/{id}) and retry if it is still assigned."],
      } },
    { id: "con-edit-version", family: "conflicts", status: 409, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/stops",
      example: problem("route_changed", 409, "Conflict", "The route changed since you read it — nothing was written; read it again (GET /v1/routes/{id}) and send its version", "/v1/routes/5d0f3a1e-8b2c-4e7d-9a61-3c4b5d6e7f80/stops"),
      text: {
          es: ["Editar una ruta con una versión vieja", "Cada edición manda la version que dio GET /v1/routes/{id}. Si desde entonces alguien cambió la ruta (otra edición, el admin, un cambio de conductor), no se escribe nada. Que el conductor complete una parada no mueve la versión.", "Vuelve a leer la ruta, aplica tu cambio sobre lo que trae y manda la versión nueva."],
          pt: ["Editar uma rota com uma versão antiga", "Cada edição envia a version que GET /v1/routes/{id} deu. Se desde então alguém mudou a rota (outra edição, o admin, uma troca de motorista), nada é gravado. O motorista concluir uma parada não muda a versão.", "Leia a rota de novo, aplique a sua mudança sobre o que ela traz e envie a versão nova."],
          en: ["Editing a route with an old version", "Every edit sends the version GET /v1/routes/{id} gave. If anyone changed the route since (another edit, the admin, a driver change), nothing is written. A driver completing a stop does not move the version.", "Read the route again, apply your change to what it answers and send the new version."],
      } },
    { id: "con-edit-confirm", family: "conflicts", status: 422, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/stops",
      example: problem("cannot_add_shelved_unconfirmed", 422, "Validation Error", "Some packages being added are at the branch — confirm they are already in the vehicle: send them, with every package confirmed so far, in confirmed_loaded_shipment_ids", "/v1/routes/5d0f3a1e-8b2c-4e7d-9a61-3c4b5d6e7f80/stops", { unconfirmed_shelved_shipment_ids: ["9e1d4c2b-7a6f-4e5d-8c3b-2a1f0e9d8c7b"] }),
      text: {
          es: ["Una ruta en camino pregunta antes de guardar", "Agregar un paquete que está en la sucursal, quitar uno que el sistema cree en el vehículo o cerrar la ruta: el API pregunta con un 422 y no escribe nada. La versión sigue valiendo.", "Pregúntale a la persona y reenvía la misma edición con la confirmación — y con todas las anteriores: el API rechaza cualquiera que no le hayas confirmado.", "En «Rutas», agrega una parada disponible a la ruta activa y guarda: aparece «¿Ya van en el vehículo?»."],
          pt: ["Uma rota em andamento pergunta antes de salvar", "Adicionar um pacote que está na filial, tirar um que o sistema acha que está no veículo ou encerrar a rota: a API pergunta com um 422 e não grava nada. A versão continua valendo.", "Pergunte à pessoa e reenvie a mesma edição com a confirmação — e com todas as anteriores: a API recusa qualquer uma que você não tenha confirmado.", "Em «Rotas», adicione uma parada disponível à rota ativa e salve: aparece «Eles já estão no veículo?»."],
          en: ["A route under way asks before saving", "Adding a package that is at the branch, removing one the system believes is in the vehicle, or closing the route: the API asks with a 422 and writes nothing. The version still holds.", "Ask the person and resend the same edit with the confirmation — and every earlier one: the API refuses any you have not confirmed.", "In «Rutas», add an available stop to the active route and save: «¿Ya van en el vehículo?» appears."],
      } },
    { id: "con-edit-closed", family: "conflicts", status: 409, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/end",
      example: problem("route_not_editable", 409, "Conflict", "The route is completed — only an assigned or active route can be edited", "/v1/routes/5d0f3a1e-8b2c-4e7d-9a61-3c4b5d6e7f80/end"),
      text: {
          es: ["Editar una ruta que ya se cerró", "Solo una ruta asignada o activa se edita; una completada o cancelada no. El estado viene en el texto de detail, no como dato aparte.", "Si necesitas el estado como dato, léelo con GET /v1/routes/{id}. Lo que falte por hacer va en otra ruta."],
          pt: ["Editar uma rota que já foi encerrada", "Só uma rota atribuída ou ativa é editada; uma concluída ou cancelada não. O status vem no texto de detail, não como dado separado.", "Se você precisa do status como dado, leia-o com GET /v1/routes/{id}. O que faltar vai em outra rota."],
          en: ["Editing a route that is closed", "Only an assigned or active route is edited; a completed or cancelled one is not. The status comes in the detail text, not as a field of its own.", "If you need the status as data, read it with GET /v1/routes/{id}. Whatever is left goes on another route."],
      } },
    { id: "con-return-kept", family: "conflicts", status: 200, kind: "behaviour", actors: ["courier"], path: "PUT /v1/routes/{id}/end",
      example: { data: { id: "5d0f3a1e-8b2c-4e7d-9a61-3c4b5d6e7f80", status: "active", version: 8, end: { mode: "round_trip", final_stop_id: null }, warnings: [{ code: "return_stop_kept", reason: "courier_en_route", requested_end_mode: "end_at_stop", end_mode: "round_trip", detail: "The end was not applied: the driver is heading back to the branch with stops still open, so the return stays and the route keeps its end" }] }, meta: { request_id: "3f9d2c1e-8b7a-4c6d-9e0f-1a2b3c4d5e6f" } },
      text: {
          es: ["Cambiar el fin con el conductor ya de regreso", "Si el conductor ya va hacia la sucursal y quedan paradas abiertas, quitar el regreso no se aplica: el API responde 200, la ruta conserva su fin y warnings trae return_stop_kept.", "Lee warnings después de cambiar el fin: un 200 no garantiza que se aplicó el que pediste."],
          pt: ["Mudar o fim com o motorista já voltando", "Se o motorista já está indo para a filial e ainda há paradas abertas, tirar o retorno não se aplica: a API responde 200, a rota mantém o fim e warnings traz return_stop_kept.", "Leia warnings depois de mudar o fim: um 200 não garante que o pedido foi aplicado."],
          en: ["Changing the end with the driver already heading back", "If the driver is already heading to the branch with stops still open, waiving the return is not applied: the API answers 200, the route keeps its end and warnings carries return_stop_kept.", "Read warnings after changing the end: a 200 does not mean the end you asked for was applied."],
      } },
    // Límite
    { id: "lim-429", family: "limits", status: 429, kind: "doc", path: "GET /v1/customers",
      headers: ["Retry-After: 37", "RateLimit-Limit: 60", "RateLimit-Remaining: 0", "RateLimit-Reset: 37", "RateLimit-Policy: 60;w=60"],
      example: problem("rate_limited", 429, "Rate Limited", "Too many requests. Check RateLimit headers for quota", "/v1/customers"),
      text: {
          es: ["Más de 60 llamadas por minuto", "Cada llave tiene 60 llamadas por minuto; pasado eso, el API responde 429 hasta que se reinicia el contador.", "Espera los segundos de Retry-After y reintenta una vez; reparte las llamadas en vez de hacerlas en ráfaga."],
          pt: ["Mais de 60 chamadas por minuto", "Cada chave tem 60 chamadas por minuto; passado isso, a API responde 429 até o contador reiniciar.", "Espere os segundos de Retry-After e tente de novo uma vez; distribua as chamadas em vez de fazê-las em rajada."],
          en: ["More than 60 calls a minute", "Each key has 60 calls a minute; past that the API answers 429 until the counter resets.", "Wait the Retry-After seconds and retry once; spread your calls instead of bursting them."],
      } },
    { id: "lim-headers", family: "limits", status: 200, kind: "behaviour", path: "GET /v1/customers",
      headers: ["RateLimit-Limit: 60", "RateLimit-Remaining: 42", "RateLimit-Reset: 18", "RateLimit-Policy: 60;w=60"],
      example: { data: [], meta: { request_id: REQUEST_ID, count: 0, has_more: false, next_cursor: null } },
      text: {
          es: ["Cuántas llamadas te quedan", "Toda respuesta trae los encabezados RateLimit-*: el límite, cuántas quedan y en cuántos segundos se reinicia.", "Léelos para frenar antes de llegar al 429."],
          pt: ["Quantas chamadas restam", "Toda resposta traz os cabeçalhos RateLimit-*: o limite, quantas restam e em quantos segundos reinicia.", "Leia-os para frear antes de chegar ao 429."],
          en: ["How many calls you have left", "Every answer carries the RateLimit-* headers: the limit, how many are left and in how many seconds it resets.", "Read them to slow down before reaching 429."],
      } },
    { id: "lim-poll", family: "limits", status: 200, kind: "behaviour", actors: ["courier"], path: "GET /v1/routes/{id}",
      example: { data: { position: { lat: 9.9219, lng: -84.0489, recorded_at: "2026-09-26T00:47:10.000+00:00", freshness: "live" } }, meta: { request_id: REQUEST_ID } },
      text: {
          es: ["Consultar una ruta más seguido que cada 15 s", "La posición del conductor cambia como mucho cada 10–15 segundos: consultar más seguido devuelve lo mismo.", "Consulta cada 15 segundos o más; solo gastas llamadas si lo haces antes."],
          pt: ["Consultar uma rota com mais frequência que a cada 15 s", "A posição do motorista muda no máximo a cada 10–15 segundos: consultar mais vezes devolve o mesmo.", "Consulte a cada 15 segundos ou mais; antes disso só gasta chamadas."],
          en: ["Polling a route faster than every 15 s", "The driver's position changes at most every 10–15 seconds: polling faster returns the same answer.", "Poll every 15 seconds or slower; faster only spends calls."],
      } },
    // Servidor y comportamientos
    { id: "srv-502", family: "server", status: 502, kind: "doc", path: "POST /v1/shipments",
      example: problem("server_error", 502, "Bad Gateway", "Upstream service unavailable", "/v1/shipments"),
      text: {
          es: ["Falla entre el API y la base de datos", "Una respuesta opaca a propósito: nunca expone detalles internos.", "Reintenta más tarde, con espera creciente, y cita el request_id a soporte."],
          pt: ["Falha entre a API e o banco de dados", "Uma resposta opaca de propósito: nunca expõe detalhes internos.", "Tente mais tarde, com espera crescente, e cite o request_id ao suporte."],
          en: ["A failure between the API and the database", "An answer opaque on purpose: it never exposes internal details.", "Retry later with a growing wait, and quote the request_id to support."],
      } },
    { id: "srv-edited-unread", family: "server", status: 502, kind: "doc", actors: ["courier"], path: "PUT /v1/routes/{id}/stops",
      example: problem("route_edited_unread", 502, "Bad Gateway", "The edit was written, but the route could not be read back — read it with GET /v1/routes/{id} before resending: a resend is refused 409", "/v1/routes/5d0f3a1e-8b2c-4e7d-9a61-3c4b5d6e7f80/stops", { version: 8, warnings: [] }),
      text: {
          es: ["Un 502 que sí guardó: route_edited_unread", "Al editar una ruta, el cambio se guardó pero el API no pudo volver a leer la ruta para devolverla. La respuesta trae la version nueva y los warnings que habría traído.", "No reintentes: un reenvío choca con la versión que el cambio ya movió y da 409. Lee la ruta (GET /v1/routes/{id}) y sigue desde ahí. El otro 502, server_error, sí se puede reintentar: distínguelos por el código."],
          pt: ["Um 502 que salvou: route_edited_unread", "Ao editar uma rota, a mudança foi salva, mas a API não conseguiu ler a rota de novo para devolvê-la. A resposta traz a version nova e os warnings que teria trazido.", "Não tente de novo: um reenvio esbarra na versão que a mudança já moveu e dá 409. Leia a rota (GET /v1/routes/{id}) e continue a partir dela. O outro 502, server_error, pode ser repetido: diferencie-os pelo código."],
          en: ["A 502 that did save: route_edited_unread", "When editing a route, the edit was written but the API could not read the route back to answer it. The answer carries the new version and the warnings it would have answered.", "Do not retry: a resend meets the version the edit already moved and is refused 409. Read the route (GET /v1/routes/{id}) and go on from there. The other 502, server_error, can be retried: tell them apart by the code."],
      } },
    { id: "srv-optimizer", family: "server", status: 503, kind: "doc", actors: ["courier"], path: "POST /v1/routes/preview",
      example: problem("optimizer_unavailable", 503, "Service Unavailable", "The route optimizer did not answer — nothing was created; try the preview again later", "/v1/routes/preview"),
      text: {
          es: ["El optimizador no respondió", "La vista previa le pregunta el orden a Google, y esta vez no contestó. No se guardó nada.", "Reintenta más tarde, o crea la ruta con tu propio orden: POST /v1/routes nunca llama al optimizador."],
          pt: ["O otimizador não respondeu", "A prévia pergunta a ordem ao Google, e desta vez ele não respondeu. Nada foi salvo.", "Tente mais tarde, ou crie a rota com a sua própria ordem: POST /v1/routes nunca chama o otimizador."],
          en: ["The optimizer did not answer", "The preview asks Google for the order, and this time it did not answer. Nothing was saved.", "Retry later, or create the route in your own order: POST /v1/routes never calls the optimizer."],
      } },
    { id: "srv-request-id", family: "server", status: 200, kind: "behaviour", path: "GET /v1/customers",
      headers: [`X-Request-Id: ${REQUEST_ID}`, "Cache-Control: no-store"],
      example: { data: [], meta: { request_id: REQUEST_ID, count: 0, has_more: false, next_cursor: null } },
      text: {
          es: ["El request_id de cada respuesta", "Toda respuesta, buena o mala, trae X-Request-Id (y el request_id en el cuerpo).", "Guárdalo en tus registros: es lo que busca soporte."],
          pt: ["O request_id de cada resposta", "Toda resposta, boa ou ruim, traz X-Request-Id (e o request_id no corpo).", "Guarde nos seus registros: é o que o suporte procura."],
          en: ["Every answer's request_id", "Every answer, good or bad, carries X-Request-Id (and request_id in the body).", "Keep it in your logs: it is what support looks up."],
      } },
    { id: "srv-privacy", family: "server", status: 200, kind: "behaviour", path: "GET /v1/routes/{id}",
      example: { data: { stops: [{ sequence: 1, address_text: "Barrio Escalante, avenida 7, calle 33", actions: [{ type: "dropoff", tracking_number: "TP-20260925-A1B2C3", status: "completed" }] }] }, meta: { request_id: REQUEST_ID } },
      text: {
          es: ["Lo que el API nunca devuelve", "Ni el nombre ni el teléfono del contacto, ni el PIN, ni las fotos de entrega, ni el teléfono del conductor: privacidad, no un error.", "No los esperes en las respuestas."],
          pt: ["O que a API nunca devolve", "Nem o nome nem o telefone do contato, nem o PIN, nem as fotos de entrega, nem o telefone do motorista: privacidade, não um erro.", "Não os espere nas respostas."],
          en: ["What the API never returns", "Not the contact's name or phone, the PIN, the delivery photos or the driver's phone: privacy, not an error.", "Do not expect them in the answers."],
      } },
];

/** The cases that apply to this copy of the examples. */
export function casesFor(actor: Actor): readonly ErrorCase[] {
    return ERR_CASES.filter((errorCase) => !errorCase.actors || errorCase.actors.includes(actor));
}
