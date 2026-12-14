<?php

/**
 * Your routes and drivers from the command line (courier keys, shipments:read).
 *
 *   cp .env.example .env        # then paste your credentials
 *   php key-check/routes.php                          # the live routes (assigned, active), newest first
 *   php key-check/routes.php --status completed,cancelled
 *   php key-check/routes.php --driver <driver-uuid>   # one driver's routes (ids from --drivers)
 *   php key-check/routes.php --all                    # follow the cursor to the end
 *   php key-check/routes.php <route-uuid>             # one route: stops in order, actions, driver's position
 *   php key-check/routes.php --drivers                # your drivers, active first
 *
 * Exit codes: 0 = ok, 1 = usage/unexpected error, 4 = route not found.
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

/**
 * The value after `--name` in `$args`; null when it is not there.
 *
 * @param list<string> $args
 */
function option(array $args, string $name): ?string
{
    $at = array_search($name, $args, true);
    return $at === false ? null : ($args[$at + 1] ?? null);
}

/** @param list<string> $args */
function printRoutes(TpClient $client, array $args): int
{
    $filters = ['status' => option($args, '--status'), 'driver_id' => option($args, '--driver')];
    $follow = in_array('--all', $args, true);
    $cursor = null;
    do {
        // A cursor only works under the filters it was issued with: send the same ones every page.
        $page = $client->listRoutes($filters + ['cursor' => $cursor]);
        foreach ($page['data'] as $route) {
            $driver = $route['driver']['name'] ?? '(no driver)';
            echo "{$route['id']}  [{$route['status']}]  {$driver}  {$route['stops_done']}/{$route['stops_total']} stops  created {$route['created_at']}\n";
        }
        $cursor = $page['meta']['next_cursor'] ?? null;
    } while ($follow && ($page['meta']['has_more'] ?? false));
    return 0;
}

function formatStop(array $stop): string
{
    $label = ($stop['return_to_base'] ?? false) ? 'return to branch' : "#{$stop['sequence']}";
    $flags = array_keys(array_filter([
        'current' => $stop['is_current'] ?? false,
        'POD' => $stop['pod_required'] ?? false,
        'PIN' => $stop['pin_required'] ?? false,
    ]));
    $lines = ["  {$label} [{$stop['status']}] {$stop['address_text']}" . ($flags === [] ? '' : '  (' . implode(', ', $flags) . ')')];
    foreach ($stop['actions'] as $action) {
        $when = $action['completed_at'] ?? (($action['failure_reason'] ?? null) !== null ? "failed: {$action['failure_reason']}" : 'pending');
        $lines[] = "      {$action['type']} " . ($action['tracking_number'] ?? '—') . " [{$action['status']}] {$when}";
    }
    return implode("\n", $lines);
}

function printRoute(TpClient $client, string $id): int
{
    $data = $client->getRoute($id)['data'];
    $paused = ($data['paused_at'] ?? null) !== null ? " paused ({$data['pause_reason']}) since {$data['paused_at']}" : '';
    echo "Route {$data['id']} [{$data['status']}]{$paused}\n";
    echo '  driver:  ' . ($data['driver']['name'] ?? '(none)') . "\n";
    echo "  created: {$data['created_at']}   started: " . ($data['started_at'] ?? '—') . '   completed: ' . ($data['completed_at'] ?? '—') . "\n";
    // The position comes only while the route is active; freshness is the admin's live-map cut.
    $position = $data['position'] ?? null;
    if ($position !== null) {
        echo "  position: {$position['lat']}, {$position['lng']}  {$position['freshness']} (recorded {$position['recorded_at']})\n";
    }
    echo "Stops:\n";
    foreach ($data['stops'] as $stop) {
        echo formatStop($stop) . "\n";
    }
    return 0;
}

function printDrivers(TpClient $client): int
{
    foreach ($client->listDrivers()['data'] as $driver) {
        echo "{$driver['id']}  {$driver['name']}  {$driver['vehicle_type']}" . ($driver['active'] ? '' : '  (inactive)') . "\n";
    }
    return 0;
}

if (getenv('TP_KEY_ID') === false || getenv('TP_KEY_ID') === '' || getenv('TP_SIGNING_SECRET') === false || getenv('TP_SIGNING_SECRET') === '') {
    fwrite(STDERR, "Missing credentials: copy .env.example to .env, paste your key id and signing secret (admin panel → Integrations), then run again.\n");
    exit(1);
}

$args = array_slice($argv, 1);

try {
    $client = new TpClient(
        keyId: getenv('TP_KEY_ID') ?: '',
        signingSecret: getenv('TP_SIGNING_SECRET') ?: '',
        baseUrl: getenv('TP_BASE_URL') ?: 'https://api.tupaquete.net',
    );
    if (in_array('--drivers', $args, true)) {
        exit(printDrivers($client));
    }
    if (isset($args[0]) && !str_starts_with($args[0], '--')) {
        exit(printRoute($client, $args[0]));
    }
    exit(printRoutes($client, $args));
} catch (ProblemDetailException $error) {
    fwrite(STDERR, 'API error ' . $error->status() . ' — ' . ($error->problem['title'] ?? '') . "\n");
    fwrite(STDERR, '  detail:     ' . ($error->problem['detail'] ?? '') . "\n");
    fwrite(STDERR, '  request_id: ' . ($error->problem['request_id'] ?? 'n/a') . "\n");
    exit($error->status() === 404 ? 4 : 1);
} catch (Throwable $error) {
    fwrite(STDERR, "Request failed: {$error->getMessage()}\n");
    exit(1);
}
