<?php

/**
 * Local tracking viewer — serves the web UI and signs API requests server-side.
 *
 *   cp .env.example .env        # then paste your credentials
 *   php -S localhost:4321 server.php
 *   open http://localhost:4321
 *
 * The browser only ever talks to THIS server; the signing secret never leaves
 * it. Follow the same pattern in your production integration: sign on your
 * backend, never in client-side code.
 */

declare(strict_types=1);

require __DIR__ . '/TpClient.php';

// Tiny .env loader — real environment variables take precedence.
$envFile = __DIR__ . '/.env';
if (is_file($envFile)) {
    foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
            continue;
        }
        [$name, $value] = explode('=', $line, 2);
        $name = trim($name);
        if (getenv($name) === false) {
            putenv($name . '=' . trim($value));
        }
    }
}

/** @param array<string, string> $extraHeaders */
function sendJson(int $status, array $payload, array $extraHeaders = []): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    foreach ($extraHeaders as $name => $value) {
        header("{$name}: {$value}");
    }
    echo json_encode($payload);
}

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$configured = (getenv('TP_KEY_ID') !== false && getenv('TP_KEY_ID') !== '')
    && (getenv('TP_SIGNING_SECRET') !== false && getenv('TP_SIGNING_SECRET') !== '');

if ($path === '/api/status') {
    // The demos this server implements — the UI shows one entry per name, and lights
    // "New customer" and "Add address" only when the server can forward those POSTs.
    sendJson(200, ['configured' => $configured, 'demos' => ['track', 'customers', 'customers:create', 'customers:addresses:create', 'customers:addresses:update', 'shipments:create', 'shipments', 'shipments:label', 'routes', 'routes:build', 'routes:driver', 'routes:edit', 'drivers']]);
    return;
}

/** A success whose status is the API's own (201 created, 200 already there) rather than a fixed one. */
final class Answer
{
    /** @param array<string, mixed> $payload */
    public function __construct(public readonly int $status, public readonly array $payload)
    {
    }
}

/** The courier's printable label: an HTML document the browser prints, not JSON. */
final class HtmlAnswer
{
    public function __construct(public readonly string $html)
    {
    }
}

/** Sign and forward one upstream call; problem+json and transport errors pass through as JSON. */
function proxy(bool $configured, callable $call, int $okStatus = 200): void
{
    if (!$configured) {
        sendJson(503, ['code' => 'not_configured', 'detail' => 'Server credentials not configured — see .env.example']);
        return;
    }
    // The viewer shows how each upstream call was signed: the client reports it, and it
    // travels back in a header (the signature shortened — see TpClient.php).
    $signed = [];
    $trace = static function () use (&$signed): array {
        $json = json_encode($signed, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        return ['x-tp-example-request' => base64_encode((string) $json)];
    };
    try {
        $client = new TpClient(
            keyId: getenv('TP_KEY_ID') ?: '',
            signingSecret: getenv('TP_SIGNING_SECRET') ?: '',
            baseUrl: getenv('TP_BASE_URL') ?: 'https://api.tupaquete.net',
        );
        $api = $client->withObserver(static function (array $request) use (&$signed): void {
            $signed[] = $request;
        });
        $result = $call($api);
        if ($result instanceof HtmlAnswer) {
            header('Content-Type: text/html; charset=utf-8');
            header('Cache-Control: no-store');
            foreach ($trace() as $name => $value) {
                header("{$name}: {$value}");
            }
            echo $result->html;
        } elseif ($result instanceof Answer) {
            sendJson($result->status, $result->payload, $trace());
        } else {
            sendJson($okStatus, $result, $trace());
        }
    } catch (ProblemDetailException $error) {
        sendJson($error->status() ?: 502, $error->problem, $trace());
    } catch (Throwable $error) {
        sendJson(502, ['detail' => 'Upstream request failed: ' . $error->getMessage()], $trace());
    }
}

/** The browser's JSON body, or null when it is not JSON — capped, these are small forms. */
function readJsonBody(int $limit = 10_000): ?array
{
    $raw = file_get_contents('php://input', false, null, 0, $limit + 1);
    if ($raw === false || $raw === '' || strlen($raw) > $limit) {
        return null;
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : null;
}

$isGet = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET';
$isPost = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
$isPatch = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'PATCH';
$isPut = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'PUT';

// GET /v1/routes/available-stops — the search, the planned stops and the cursor pass through; only the signature is added here.
if ($path === '/api/routes/available-stops') {
    $filters = array_intersect_key($_GET, array_flip(['q', 'planned', 'cursor', 'limit']));
    proxy($configured, static fn (TpClient $client): array => $client->listAvailableStops($filters));
    return;
}

// POST /v1/routes/preview and POST /v1/routes. The builder's body — the driver, the stop ids
// and how the route ends — travels upstream as the browser built it; the API judges every
// stop against the key's branch, never this server. A JSON list is not a route: refused here.
if ($isPost && ($path === '/api/routes/preview' || $path === '/api/routes')) {
    $body = readJsonBody();
    if ($body === null || array_is_list($body)) {
        sendJson(400, ['detail' => 'Expected a JSON body with the driver and the stops']);
        return;
    }
    if ($path === '/api/routes/preview') {
        proxy($configured, static fn (TpClient $client): array => $client->previewRoute($body));
        return;
    }
    proxy($configured, static function (TpClient $client) use ($body): Answer {
        $answer = $client->createRoute($body);
        $created = (bool) $answer['created'];
        unset($answer['created']);
        return new Answer($created ? 201 : 200, $answer);
    });
    return;
}

// GET /v1/routes — the browser's filters and cursor pass through; only the signature is added here.
if ($path === '/api/routes') {
    $filters = array_intersect_key($_GET, array_flip(['status', 'driver_id', 'created_from', 'created_to', 'cursor', 'limit']));
    proxy($configured, static fn (TpClient $client): array => $client->listRoutes($filters));
    return;
}

// PUT /v1/routes/{id}/driver. Only the driver id travels upstream; the API judges the route
// and the driver against the key's branch, never this server.
if ($isPut && preg_match('#^/api/routes/([^/]+)/driver$#', (string) $path, $match) === 1) {
    $body = readJsonBody();
    if ($body === null || array_is_list($body) || !is_string($body['driver_id'] ?? null)) {
        sendJson(400, ['detail' => 'Expected a JSON body with driver_id']);
        return;
    }
    $routeId = rawurldecode($match[1]);
    $driverId = $body['driver_id'];
    proxy($configured, static fn (TpClient $client): array => $client->changeRouteDriver($routeId, $driverId));
    return;
}

// PUT /v1/routes/{id}/stops and PUT /v1/routes/{id}/end. The browser's body — the version, the
// stops or the end, and the confirmations — travels upstream as it was built; the API judges the
// route, the stops and every confirmation against the key's branch, never this server.
if ($isPut && preg_match('#^/api/routes/([^/]+)/(stops|end)$#', (string) $path, $match) === 1) {
    $body = readJsonBody();
    if ($body === null || array_is_list($body) || !is_int($body['version'] ?? null)) {
        sendJson(400, ['detail' => "Expected a JSON body with the route's version"]);
        return;
    }
    $routeId = rawurldecode($match[1]);
    $part = $match[2];
    proxy($configured, static fn (TpClient $client): array => $part === 'stops'
        ? $client->setRouteStops($routeId, $body)
        : $client->setRouteEnd($routeId, $body));
    return;
}

if (preg_match('#^/api/routes/([^/]+)$#', (string) $path, $match) === 1) {
    $routeId = rawurldecode($match[1]);
    proxy($configured, static fn (TpClient $client): array => $client->getRoute($routeId));
    return;
}

if ($path === '/api/drivers') {
    proxy($configured, static fn (TpClient $client): array => $client->listDrivers());
    return;
}

if ($path === '/api/track') {
    $reference = $_GET['ref'] ?? '';
    if ($reference === '') {
        sendJson(400, ['detail' => 'Missing ?ref= parameter']);
        return;
    }
    proxy($configured, static fn (TpClient $client): array => $client->track($reference));
    return;
}

// POST /v1/shipments. The wizard's body travels upstream as the browser built it — the API
// decides the merchant and the branch from the key, never from this server. The API's own
// status reaches the browser: 201 with the tracking number, or the refusal.
if ($path === '/api/shipments' && $isPost) {
    $body = readJsonBody(20_000);
    if ($body === null) {
        sendJson(400, ['detail' => 'Expected a JSON body with the shipment']);
        return;
    }
    proxy($configured, static function (TpClient $client) use ($body): Answer {
        $answer = $client->createShipment($body);
        $created = (bool) $answer['created'];
        unset($answer['created']);
        return new Answer($created ? 201 : 200, $answer);
    });
    return;
}

// GET /v1/shipments — the browser's filters and cursor pass through; only the signature is added here.
if ($path === '/api/shipments' && $isGet) {
    $filters = array_intersect_key($_GET, array_flip(['status', 'created_from', 'created_to', 'q', 'cursor', 'limit']));
    proxy($configured, static fn (TpClient $client): array => $client->listShipments($filters));
    return;
}

// GET /v1/shipments/{tracking_number}/label — the data (JSON) or the printable label (HTML).
if ($isGet && preg_match('#^/api/shipments/([^/]+)/label$#', (string) $path, $match) === 1) {
    $trackingNumber = rawurldecode($match[1]);
    if (($_GET['format'] ?? '') === 'html') {
        proxy($configured, static fn (TpClient $client): HtmlAnswer => new HtmlAnswer($client->getShipmentLabelHtml($trackingNumber)));
        return;
    }
    proxy($configured, static fn (TpClient $client): array => $client->getShipmentLabel($trackingNumber));
    return;
}

// PATCH /v1/customers/{id}/addresses/{addressId}. One change per request — {"is_default": true},
// {"active": false} or {"active": true} — and the API's own answer reaches the browser: 200 with
// the address, 409 when the change is refused (switching off the default, making a switched-off
// address the default), 404 when the address is not one of the record's.
if ($isPatch && preg_match('#^/api/customers/([^/]+)/addresses/([^/]+)$#', (string) $path, $match) === 1) {
    $fields = readJsonBody();
    $oneChange = $fields !== null && ((($fields['is_default'] ?? null) === true) !== is_bool($fields['active'] ?? null));
    if (!$oneChange) {
        sendJson(400, ['detail' => 'Expected a JSON body with exactly one change: is_default true, active false, or active true']);
        return;
    }
    $customerId = rawurldecode($match[1]);
    $addressId = rawurldecode($match[2]);
    proxy($configured, static fn (TpClient $client): array => $client->updateCustomerAddress(
        $customerId,
        $addressId,
        ($fields['is_default'] ?? null) === true,
        isset($fields['active']) ? (bool) $fields['active'] : null,
    ));
    return;
}

// POST /v1/customers. Only the fields of the form travel upstream — never a merchant or
// a tenant from the browser: the directory comes from the key. The API answers 201, or
// 409 with `existing_id` when that name already exists on that number; both reach the
// browser as they are.
if ($path === '/api/customers' && $isPost) {
    $fields = readJsonBody();
    if ($fields === null) {
        sendJson(400, ['detail' => 'Expected a JSON body with name and phone']);
        return;
    }
    proxy($configured, static fn (TpClient $client): array => $client->createCustomer(
        (string) ($fields['name'] ?? ''),
        (string) ($fields['phone'] ?? ''),
        isset($fields['email']) ? (string) $fields['email'] : null,
    ), 201);
    return;
}

// POST /v1/customers/{id}/addresses. The form's fields travel upstream and nothing else —
// the record's directory is checked by the API against the key. The API's own status
// reaches the browser: 201 for a new address, 200 when the record already had one there.
if ($isPost && preg_match('#^/api/customers/([^/]+)/addresses$#', (string) $path, $match) === 1) {
    $fields = readJsonBody();
    $location = $fields['location'] ?? null;
    // Numbers or nothing: a missing coordinate must never travel as 0 — (0, lng) is a real point.
    if ($fields === null || !is_array($location) || !is_numeric($location['lat'] ?? null) || !is_numeric($location['lng'] ?? null)) {
        sendJson(400, ['detail' => 'Expected a JSON body with address_text and location { lat, lng } as numbers']);
        return;
    }
    $customerId = rawurldecode($match[1]);
    proxy($configured, static function (TpClient $client) use ($customerId, $fields, $location): Answer {
        $answer = $client->addCustomerAddress(
            $customerId,
            (string) ($fields['address_text'] ?? ''),
            (float) $location['lat'],
            (float) $location['lng'],
            isset($fields['address_detail']) ? (string) $fields['address_detail'] : null,
            (bool) ($fields['is_default'] ?? false),
        );
        $created = (bool) $answer['created'];
        unset($answer['created']);
        return new Answer($created ? 201 : 200, $answer);
    });
    return;
}

if ($path === '/api/customers') {
    // The browser's filters pass through untouched; only the signature is added here.
    $filters = array_intersect_key($_GET, array_flip(['q', 'phone', 'sort', 'cursor', 'limit']));
    if (($_GET['include_inactive_addresses'] ?? '') === 'true') {
        $filters['include_inactive'] = true;
    }
    proxy($configured, static fn (TpClient $client): array => $client->listCustomers($filters));
    return;
}

if (preg_match('#^/api/customers/([^/]+)$#', (string) $path, $match) === 1) {
    $id = rawurldecode($match[1]);
    $includeInactive = ($_GET['include_inactive_addresses'] ?? '') === 'true';
    proxy($configured, static fn (TpClient $client): array => $client->getCustomer($id, $includeInactive));
    return;
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
readfile(__DIR__ . '/public/index.html');
