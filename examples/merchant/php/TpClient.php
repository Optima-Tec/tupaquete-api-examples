<?php

/**
 * tupaquete.net API client — PHP 8.1+, curl extension only.
 *
 * Every request is authenticated with an HMAC-SHA256 signature computed over:
 *
 *   METHOD \n PATH+QUERY \n TIMESTAMP_MS \n SHA256_HEX(BODY)
 *
 * and sent in three headers: x-tp-key-id, x-tp-timestamp, x-tp-signature.
 * The server rejects timestamps outside a ±5 minute window (anti-replay),
 * so make sure the client machine's clock is NTP-synced.
 *
 * Errors follow RFC 9457 (application/problem+json) and are thrown as
 * ProblemDetailException so callers can branch on status() and the body.
 */

declare(strict_types=1);

final class ProblemDetailException extends RuntimeException
{
    /** @param array<string, mixed> $problem RFC 9457 problem body */
    public function __construct(public readonly array $problem)
    {
        parent::__construct(sprintf(
            '%d %s: %s',
            $this->status(),
            (string) ($problem['title'] ?? ''),
            (string) ($problem['detail'] ?? ''),
        ));
    }

    public function status(): int
    {
        return (int) ($this->problem['status'] ?? 0);
    }
}

final class TpClient
{
    private readonly string $baseUrl;

    /** Set only on the copies withObserver() hands out. */
    private ?Closure $observer = null;

    public function __construct(
        private readonly string $keyId,
        private readonly string $signingSecret,
        string $baseUrl = 'https://api.tupaquete.net',
    ) {
        if ($keyId === '' || $signingSecret === '') {
            throw new InvalidArgumentException('keyId and signingSecret are required — see .env.example');
        }
        $this->baseUrl = rtrim($baseUrl, '/');
    }

    /**
     * The same client, reporting every request it signs to `$observer` — the viewer's
     * server uses it to show the browser how each call was built. Your integration does
     * not need it. A copy: the client it came from keeps reporting to no one.
     *
     * @param callable(array{method: string, url: string, headers: array<string, string>, signing_string: string}): void $observer
     */
    public function withObserver(callable $observer): self
    {
        $observed = clone $this;
        $observed->observer = Closure::fromCallable($observer);
        return $observed;
    }

    /**
     * Sign, send and decode the JSON answer. Retries once on 429 honoring Retry-After.
     *
     * @return array<string, mixed> decoded JSON response
     */
    public function request(string $method, string $pathAndQuery, string $body = ''): array
    {
        return $this->send($method, $pathAndQuery, $body)['body'];
    }

    /**
     * Sign and send a request; answers the status and the decoded body of a 2xx — for the
     * calls whose status carries meaning (201 created vs 200 already there) — and throws
     * ProblemDetailException for anything else. Retries once on 429 honoring Retry-After.
     *
     * @return array{status: int, body: array<string, mixed>}
     */
    public function send(string $method, string $pathAndQuery, string $body = ''): array
    {
        $answer = $this->exchange($method, $pathAndQuery, $body);
        /** @var array<string, mixed>|null $decoded */
        $decoded = json_decode($answer['raw'], true);
        return ['status' => $answer['status'], 'body' => is_array($decoded) ? $decoded : []];
    }

    /**
     * Sign and send a request whose 2xx answer is a document rather than JSON (the
     * printable label); answers its body as a string. Errors stay problem+json and are
     * thrown as ProblemDetailException, as with send().
     */
    public function sendText(string $method, string $pathAndQuery, string $body = ''): string
    {
        return $this->exchange($method, $pathAndQuery, $body)['raw'];
    }

    /**
     * The signed round trip both send() and sendText() share: the status and the raw
     * body of a 2xx, ProblemDetailException for anything else. Retries once on 429
     * honoring Retry-After.
     *
     * @return array{status: int, raw: string}
     */
    private function exchange(string $method, string $pathAndQuery, string $body, bool $retryOn429 = true): array
    {
        $timestamp = (string) (int) (microtime(true) * 1000);
        $bodyHash = hash('sha256', $body);
        $signingString = "{$method}\n{$pathAndQuery}\n{$timestamp}\n{$bodyHash}";
        $signature = hash_hmac('sha256', $signingString, $this->signingSecret);

        // Tell an observer (the viewer's server) how the call was signed. The signature
        // goes out shortened: shown whole, it could replay this same call for 5 minutes.
        if ($this->observer !== null) {
            ($this->observer)([
                'method' => $method,
                'url' => $this->baseUrl . $pathAndQuery,
                'headers' => ['x-tp-key-id' => $this->keyId, 'x-tp-timestamp' => $timestamp, 'x-tp-signature' => substr($signature, 0, 12) . '…'],
                'signing_string' => $signingString,
            ]);
        }

        $headers = [
            "x-tp-key-id: {$this->keyId}",
            "x-tp-timestamp: {$timestamp}",
            "x-tp-signature: {$signature}",
        ];
        if ($body !== '') {
            $headers[] = 'content-type: application/json';
        }

        $responseHeaders = [];
        $curl = curl_init($this->baseUrl . $pathAndQuery);
        curl_setopt_array($curl, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 30,
            // Identify your integration: default library UAs are rejected
            // by the edge's bot protection.
            CURLOPT_USERAGENT => 'tupaquete-example/1.0 (php)',
            CURLOPT_HEADERFUNCTION => static function ($curl, string $line) use (&$responseHeaders): int {
                $parts = explode(':', $line, 2);
                if (count($parts) === 2) {
                    $responseHeaders[strtolower(trim($parts[0]))] = trim($parts[1]);
                }
                return strlen($line);
            },
        ]);
        if ($body !== '') {
            curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
        }

        $raw = curl_exec($curl);
        if ($raw === false) {
            throw new RuntimeException('Request failed: ' . curl_error($curl));
        }
        $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);

        if ($status === 429 && $retryOn429) {
            sleep((int) ceil((float) ($responseHeaders['retry-after'] ?? '1')));
            // Re-sign on retry: the timestamp must be fresh.
            return $this->exchange($method, $pathAndQuery, $body, false);
        }

        if ($status >= 400) {
            /** @var array<string, mixed>|null $decoded */
            $decoded = json_decode((string) $raw, true);
            // Non-JSON error (e.g. an edge/WAF block page): synthesize one.
            $problem = is_array($decoded) ? $decoded : [
                'title' => 'Error',
                'detail' => substr((string) $raw, 0, 200),
            ];
            throw new ProblemDetailException($problem + ['status' => $status]);
        }
        return ['status' => $status, 'raw' => (string) $raw];
    }

    /**
     * Track a shipment by the reference you supplied when it was created.
     *
     * @return array<string, mixed> { data: TrackingResponse, meta } — see the live API reference
     */
    public function track(string $externalRef): array
    {
        return $this->request('GET', '/v1/track/' . rawurlencode($externalRef));
    }

    /**
     * One page of your end customers with their active addresses and shipment counts.
     *
     * `q` is a substring search on name or phone; `phone` an exact E.164 match
     * (every record on that number — identity is phone + name); `sort` is
     * "name" (A to Z, the admin's order) or "created_at" (oldest first, the
     * default); `cursor` comes from meta.next_cursor of the previous page.
     *
     * @param array{q?: string, phone?: string, sort?: string, cursor?: string, limit?: int|string} $filters
     * @return array<string, mixed> { data: Customer[], meta: { count, has_more, next_cursor } }
     */
    public function listCustomers(array $filters = []): array
    {
        $params = [];
        foreach (['q', 'sort', 'phone', 'cursor', 'limit'] as $name) {
            if (isset($filters[$name]) && $filters[$name] !== '') {
                $params[$name] = (string) $filters[$name];
            }
        }
        // `include_inactive` adds the addresses that were switched off (after the active ones, active: false).
        if (!empty($filters['include_inactive'])) {
            $params['include_inactive_addresses'] = 'true';
        }
        // The query string is part of the signature: sign exactly what you send.
        $query = $params === [] ? '' : '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
        return $this->request('GET', '/v1/customers' . $query);
    }

    /**
     * One customer with its active addresses; 404 problem+json outside your scope.
     *
     * @return array<string, mixed>
     */
    public function getCustomer(string $id, bool $includeInactive = false): array
    {
        // `$includeInactive` lists the switched-off addresses too, after the active ones —
        // the ones you can switch back on with updateCustomerAddress().
        $query = $includeInactive ? '?include_inactive_addresses=true' : '';
        return $this->request('GET', '/v1/customers/' . rawurlencode($id) . $query);
    }

    /**
     * Create an end customer (needs the customers:write scope). `phone` is required,
     * strict E.164. The directory comes from YOUR KEY, never from the body: a merchant
     * key creates in its own; a courier key creates a walk-in, or passes `merchantId` to
     * create on behalf of one of its merchants. Same phone + same name as a live record
     * answers 409 with `existing_id` — reuse that record instead of creating another,
     * which also makes this call safe to retry. The JSON body is part of the signature:
     * sign exactly the bytes you send.
     *
     * @return array<string, mixed> { data: Customer, meta }
     */
    public function createCustomer(string $name, string $phone, ?string $email = null, ?string $merchantId = null): array
    {
        $fields = ['name' => $name, 'phone' => $phone];
        if ($email !== null && $email !== '') {
            $fields['email'] = $email;
        }
        if ($merchantId !== null && $merchantId !== '') {
            $fields['merchant_id'] = $merchantId;
        }
        return $this->request('POST', '/v1/customers', json_encode($fields, JSON_THROW_ON_ERROR));
    }

    /**
     * Add an address to one of your end customers (needs customers:write). `lat`/`lng` are
     * REQUIRED — the API does not geocode, so capture the point on your side (a map pin,
     * your own geocoder). One address per point: a point the record already has answers
     * 200 with the stored address (its text is never rewritten) instead of a duplicate,
     * which also makes this call safe to retry; a new one answers 201. `isDefault` makes
     * it the record's default; the first address of a record is its default anyway.
     *
     * @return array<string, mixed> { created: bool, data: CustomerAddress, meta } — created is the 201
     */
    public function addCustomerAddress(string $customerId, string $addressText, float $lat, float $lng, ?string $addressDetail = null, bool $isDefault = false): array
    {
        $fields = ['address_text' => $addressText, 'location' => ['lat' => $lat, 'lng' => $lng]];
        if ($addressDetail !== null && $addressDetail !== '') {
            $fields['address_detail'] = $addressDetail;
        }
        if ($isDefault) {
            $fields['is_default'] = true;
        }
        $answer = $this->send('POST', '/v1/customers/' . rawurlencode($customerId) . '/addresses', json_encode($fields, JSON_THROW_ON_ERROR));
        return ['created' => $answer['status'] === 201] + $answer['body'];
    }

    /**
     * Change one address of a customer (needs customers:write) — ONE change per call,
     * each a whole state, so the call is safe to repeat:
     *   isDefault: true  → make it the record's default (the previous one is cleared)
     *   active: false    → switch it off: it leaves the reads unless asked for and is no
     *                      longer offered for new shipments; nothing is deleted
     *   active: true     → switch it back on (it takes the default only if the record has none)
     * 409 problem+json when the address is the record's default and you switch it off
     * (make another one the default first), or when a switched-off address is asked to
     * be the default. 404 when the address is not one of the record's, or was replaced
     * by a correction. Returns ['data' => CustomerAddress, 'meta' => ...].
     */
    public function updateCustomerAddress(string $customerId, string $addressId, bool $isDefault = false, ?bool $active = null): array
    {
        $fields = $isDefault ? ['is_default' => true] : ['active' => (bool) $active];
        $path = '/v1/customers/' . rawurlencode($customerId) . '/addresses/' . rawurlencode($addressId);
        return $this->request('PATCH', $path, json_encode($fields, JSON_THROW_ON_ERROR));
    }

    /**
     * The courier's branches (merchant keys only), active first then by name — each
     * { id, slug, name, timezone, active }. A shipment names the branch it leaves from
     * (or arrives at, for a pickup) by its slug or id.
     *
     * @return array<string, mixed> { data: Branch[], meta }
     */
    public function listBranches(): array
    {
        return $this->request('GET', '/v1/branches');
    }

    /**
     * Your shipments, newest first (shipments:read AND customers:read — each carries the
     * person's name and phone). A merchant key reads its merchant's, a courier key its
     * branch's, whoever created them. `status` is a comma list (assigned, in_transit,
     * at_branch, delivered, failed, return_pending, returned, cancelled); `created_from`
     * (inclusive) and `created_to` (exclusive) are ISO instants WITH an offset; `q` is a
     * tracking number or your order_ref, exact. A cursor only works under its filters.
     *
     * @param array{status?: string, created_from?: string, created_to?: string, q?: string, cursor?: string, limit?: int|string} $filters
     * @return array<string, mixed> { data: Shipment[], meta: { count, has_more, next_cursor } }
     */
    public function listShipments(array $filters = []): array
    {
        $params = [];
        foreach (['status', 'created_from', 'created_to', 'q', 'cursor', 'limit'] as $name) {
            if (isset($filters[$name]) && $filters[$name] !== '') {
                $params[$name] = (string) $filters[$name];
            }
        }
        // The query string is part of the signature: sign exactly what you send.
        $query = $params === [] ? '' : '?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
        return $this->request('GET', '/v1/shipments' . $query);
    }

    /**
     * One shipment's label data, by tracking number: the shipment, the QR's content (the
     * URL the courier's scanner reads — send it to your printer's own QR command) and the
     * QR as SVG, the courier's name and the support phone. Everything to lay out your own
     * label. A shipment out of your key's reach is a 404, like one that does not exist.
     *
     * @return array<string, mixed> { data: ShipmentLabel, meta }
     */
    public function getShipmentLabel(string $trackingNumber): array
    {
        return $this->request('GET', '/v1/shipments/' . rawurlencode($trackingNumber) . '/label');
    }

    /**
     * The courier's printable label (80 mm thermal, Spanish), as an HTML document ready
     * for a browser's print dialog. One request per label: mind the 60-a-minute limit.
     */
    public function getShipmentLabelHtml(string $trackingNumber): string
    {
        return $this->sendText('GET', '/v1/shipments/' . rawurlencode($trackingNumber) . '/label?format=html');
    }

    /**
     * Create a shipment (needs shipments:write). `order_ref` is required and unique within
     * your key's namespace: the same one again answers 409 with the shipment already
     * created (its tracking_number), so a retry never creates a second one. The person
     * comes by `customer_id` (+ optional `address_id`) or inline (name, E.164 phone,
     * address_text + location, or request_location: true). A merchant key's shipments are
     * its own merchant's — never send merchant_id with one; a courier key files under its
     * own branch. The PIN is never returned.
     *
     * @param array<string, mixed> $body the shipment, as POST /v1/shipments takes it
     * @return array<string, mixed> { created: bool, data, meta } — created is the 201
     */
    public function createShipment(array $body): array
    {
        $answer = $this->send('POST', '/v1/shipments', json_encode($body, JSON_THROW_ON_ERROR));
        return ['created' => $answer['status'] === 201] + $answer['body'];
    }
}
