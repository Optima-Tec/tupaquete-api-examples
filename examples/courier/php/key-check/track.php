<?php

/**
 * Track a shipment from the command line.
 *
 *   cp .env.example .env        # then paste your credentials
 *   php key-check/track.php YOUR-REFERENCE
 *
 * Exit codes: 0 = found, 1 = usage/unexpected error, 4 = reference not found.
 */

declare(strict_types=1);

require __DIR__ . '/../TpClient.php';

// Tiny .env loader — real environment variables take precedence.
$envFile = __DIR__ . '/../.env';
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

$reference = $argv[1] ?? null;
if ($reference === null) {
    fwrite(STDERR, "Usage: php key-check/track.php <external-reference>\n");
    exit(1);
}

function formatStop(array $stop, int $index): string
{
    $when = $stop['completed_at'] ?? 'pending';
    $window = $stop['window_start'] !== null
        ? " (window {$stop['window_start']} -> {$stop['window_end']})"
        : '';
    $failure = $stop['failure_reason'] !== null ? " — reason: {$stop['failure_reason']}" : '';
    return "  {$index}. [{$stop['status']}] {$stop['type']} @ {$stop['address_text']}"
        . " — {$when}{$window}{$failure}";
}

if (getenv('TP_KEY_ID') === false || getenv('TP_KEY_ID') === '' || getenv('TP_SIGNING_SECRET') === false || getenv('TP_SIGNING_SECRET') === '') {
    fwrite(STDERR, "Missing credentials: copy .env.example to .env, paste your key id and signing secret (admin panel → Integrations), then run again.\n");
    exit(1);
}

try {
    $client = new TpClient(
        keyId: getenv('TP_KEY_ID') ?: '',
        signingSecret: getenv('TP_SIGNING_SECRET') ?: '',
        baseUrl: getenv('TP_BASE_URL') ?: 'https://api.tupaquete.net',
    );
    $data = $client->track($reference)['data'];
} catch (ProblemDetailException $error) {
    fwrite(STDERR, 'API error ' . $error->status() . ' — ' . ($error->problem['title'] ?? '') . "\n");
    fwrite(STDERR, '  detail:     ' . ($error->problem['detail'] ?? '') . "\n");
    fwrite(STDERR, '  request_id: ' . ($error->problem['request_id'] ?? 'n/a') . "\n");
    exit($error->status() === 404 ? 4 : 1);
} catch (Throwable $error) {
    fwrite(STDERR, "Request failed: {$error->getMessage()}\n");
    exit(1);
}

echo "Shipment {$data['external_ref']}\n";
if (!empty($data['tracking_number'])) {
    echo "  tracking: {$data['tracking_number']}\n";
}
echo "  status:   {$data['status']}\n";
echo "  service:  {$data['service_type']}   priority: {$data['priority']}\n";
echo "  created:  {$data['created_at']}   updated: {$data['updated_at']}\n";
echo "Timeline:\n";
foreach ($data['stops'] as $index => $stop) {
    echo formatStop($stop, $index + 1) . "\n";
}
