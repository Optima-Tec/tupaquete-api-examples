<?php

/**
 * The courier's branches from the command line (merchant keys only).
 * A shipment names the branch it leaves from (or arrives at, for a pickup) by its slug or id.
 *
 *   cp .env.example .env        # then paste your credentials
 *   php key-check/branches.php
 *
 * Exit codes: 0 = ok, 1 = usage/unexpected error.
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

/** Column padding that counts characters, not bytes (sprintf('%-16s') breaks on accents). */
function pad(string $text, int $width): string
{
    return $text . str_repeat(' ', max(0, $width - mb_strlen($text)));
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
    foreach ($client->listBranches()['data'] as $branch) {
        $inactive = $branch['active'] ? '' : '  inactive';
        echo pad($branch['slug'], 16) . " {$branch['name']}  ({$branch['timezone']}){$inactive}  {$branch['id']}\n";
    }
} catch (ProblemDetailException $error) {
    fwrite(STDERR, 'API error ' . $error->status() . ' — ' . ($error->problem['title'] ?? '') . "\n");
    fwrite(STDERR, '  detail:     ' . ($error->problem['detail'] ?? '') . "\n");
    fwrite(STDERR, '  request_id: ' . ($error->problem['request_id'] ?? 'n/a') . "\n");
    exit(1);
} catch (Throwable $error) {
    fwrite(STDERR, "Request failed: {$error->getMessage()}\n");
    exit(1);
}
