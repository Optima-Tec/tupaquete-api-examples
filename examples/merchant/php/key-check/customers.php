<?php

/**
 * Your end customers from the command line: list, search, read one — and write.
 *
 *   cp .env.example .env        # then paste your credentials
 *   php key-check/customers.php                    # the directory, A to Z (first page)
 *   php key-check/customers.php ana                # name or phone containing "ana"
 *   php key-check/customers.php +50688881234       # every record on that exact number
 *   php key-check/customers.php --id <uuid>        # one record with its addresses
 *       #   --inactive           list the switched-off addresses too
 *   php key-check/customers.php --all              # follow the cursor to the end
 *
 *   php key-check/customers.php --create "Ana Rojas" "8888 1234"
 *       # a new record, or the one already on file (409): prints its id either way
 *       #   --email <address>    optional
 *       #   --merchant <uuid>    courier keys only: create it for one of your merchants
 *       #                        (a merchant key's directory comes from the key itself)
 *   php key-check/customers.php --add-address <uuid> "Casa, Escazú" 9.918 -84.135
 *       # an address at that point (lat lng), or the one the record already has there (200)
 *       #   --detail "Portón negro"   optional directions for the courier
 *       #   --default                 make it the record's default (the first one always is)
 *   php key-check/customers.php --set-default <customer-uuid> <address-uuid>   # make it the default
 *   php key-check/customers.php --deactivate  <customer-uuid> <address-uuid>   # switch it off (not the default: 409)
 *   php key-check/customers.php --reactivate  <customer-uuid> <address-uuid>   # switch it back on
 *
 * Exit codes: 0 = ok (a write that created, or found it already on file),
 * 1 = usage/unexpected error, 4 = record not found.
 */

declare(strict_types=1);

require __DIR__ . '/../TpClient.php';

// This example's country. The API never assumes one: `phone` must be E.164 as
// stored, so the conversion of what the operator types happens HERE.
const DEFAULT_COUNTRY = '506';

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

/** What the operator typed as a phone → E.164 with this example's country; null when it is not a phone. */
function toE164(string $text): ?string
{
    $digits = preg_replace('/\D/', '', $text) ?? '';
    if ($digits === '' || preg_match('/^[\d\s+().-]+$/', $text) !== 1 || strlen($digits) < 7) {
        return null;
    }
    $hasCountry = str_starts_with($text, '+') || (strlen($digits) > 8 && str_starts_with($digits, DEFAULT_COUNTRY));
    return $hasCountry ? '+' . $digits : '+' . DEFAULT_COUNTRY . $digits;
}

/** A full phone → exact `phone`; anything else → substring `q`. */
function filtersFor(string $text): array
{
    $phone = toE164($text);
    return $phone !== null ? ['phone' => $phone] : ['q' => $text];
}

/** A coordinate as typed → a float; null when it is not one ("", "9,9", "north"). */
function coordinate(?string $text): ?float
{
    if ($text === null || !is_numeric(trim($text))) {
        return null;
    }
    $value = (float) trim($text);
    return is_finite($value) ? $value : null;
}

/**
 * Take `--name value` out of `$args`; null when it is not there.
 *
 * @param list<string> $args
 */
function takeOption(array &$args, string $name): ?string
{
    $at = array_search($name, $args, true);
    if ($at === false) {
        return null;
    }
    $value = $args[$at + 1] ?? null;
    array_splice($args, $at, 2);
    return $value;
}

/**
 * Take a bare `--flag` out of `$args`; true when it was there.
 *
 * @param list<string> $args
 */
function takeFlag(array &$args, string $name): bool
{
    $at = array_search($name, $args, true);
    if ($at === false) {
        return false;
    }
    array_splice($args, $at, 1);
    return true;
}

function usage(string $line): int
{
    fwrite(STDERR, "Usage: php key-check/customers.php {$line}\n");
    return 1;
}

function formatRecord(array $record): string
{
    $counts = 'recibe ' . $record['shipments']['received'];
    if ($record['shipments']['sent'] > 0) {
        $counts .= ' · envía ' . $record['shipments']['sent'];
    }
    $merchant = $record['merchant']['name'] ?? 'walk-in';
    $default = null;
    foreach ($record['addresses'] as $address) {
        if ($address['is_default']) {
            $default = $address;
        }
    }
    $where = $default['address_text'] ?? '(no default address)';
    return pad($record['name'], 28) . ' ' . pad($record['phone'] ?? '-', 15) . ' ' . pad($counts, 24) . ' ' . pad($merchant, 18) . ' ' . $where;
}

/** Column padding that counts characters, not bytes (sprintf('%-28s') breaks on accents). */
function pad(string $text, int $width): string
{
    return $text . str_repeat(' ', max(0, $width - mb_strlen($text)));
}

function describeAddress(array $address): string
{
    $flag = ($address['is_default'] ? ' [default]' : '') . ((($address['active'] ?? true) === false) ? ' [off]' : '');
    $where = $address['location'] !== null ? " ({$address['location']['lat']}, {$address['location']['lng']})" : ' (no location)';
    $district = $address['district'] !== null ? " — {$address['district']['name']}, {$address['district']['canton']}" : '';
    $detail = $address['address_detail'] !== null ? " — {$address['address_detail']}" : '';
    return "{$address['address_text']}{$flag}{$detail}{$district}{$where}";
}

/** One result line of a write: `created` or `existing`, then the id — easy to read back in a shell. */
function writeLine(bool $created, string $id, string $text): string
{
    return ($created ? 'created ' : 'existing') . "  {$id}  {$text}";
}

/** @param list<string> $args */
function listCommand(TpClient $client, array $args, bool $follow): int
{
    $filters = $args === [] ? [] : filtersFor(implode(' ', $args));
    $cursor = null;
    do {
        $page = $client->listCustomers($filters + ['sort' => 'name', 'limit' => 50, 'cursor' => $cursor]);
        foreach ($page['data'] as $record) {
            echo formatRecord($record) . "\n";
        }
        $cursor = $page['meta']['next_cursor'] ?? null;
    } while ($follow && ($page['meta']['has_more'] ?? false));
    if ($cursor !== null && !$follow) {
        fwrite(STDERR, "… more records: run again with --all\n");
    }
    return 0;
}

/** @param list<string> $args */
function showCommand(TpClient $client, array $args): int
{
    $includeInactive = takeFlag($args, '--inactive');
    if (!isset($args[0])) {
        return usage('--id <uuid> [--inactive]');
    }
    $record = $client->getCustomer($args[0], $includeInactive)['data'];
    echo formatRecord($record) . "\n";
    foreach ($record['addresses'] as $address) {
        echo '  - ' . describeAddress($address) . "\n";
    }
    return 0;
}

/** @param list<string> $args */
function createCommand(TpClient $client, array $args): int
{
    $email = takeOption($args, '--email');
    $merchantId = takeOption($args, '--merchant');
    $name = $args[0] ?? '';
    $phone = isset($args[1]) ? toE164($args[1]) : null;
    if ($name === '' || $phone === null) {
        return usage('--create "<name>" <phone> [--email <address>] [--merchant <uuid>]');
    }
    try {
        $record = $client->createCustomer($name, $phone, $email, $merchantId)['data'];
        echo writeLine(true, $record['id'], "{$record['name']}  {$record['phone']}") . "\n";
    } catch (ProblemDetailException $error) {
        // That name is already on that number: the record is on file, so reuse it instead
        // of creating a second one. This is also what makes a retry after a timeout safe.
        if ($error->status() !== 409) {
            throw $error;
        }
        echo writeLine(false, (string) ($error->problem['existing_id'] ?? ''), "{$name}  {$phone}") . "\n";
        fwrite(STDERR, "409: that name is already on that number, so this is the record on file.\n");
    }
    return 0;
}

/** @param list<string> $args */
function addAddressCommand(TpClient $client, array $args): int
{
    $addressDetail = takeOption($args, '--detail');
    $isDefault = takeFlag($args, '--default');
    $customerId = $args[0] ?? '';
    $addressText = $args[1] ?? '';
    $lat = coordinate($args[2] ?? null);
    $lng = coordinate($args[3] ?? null);
    if ($customerId === '' || $addressText === '' || $lat === null || $lng === null) {
        return usage('--add-address <uuid> "<address>" <lat> <lng> [--detail "<directions>"] [--default]');
    }
    // The API does not geocode: the point comes from your side (a map pin, your own geocoder).
    $answer = $client->addCustomerAddress($customerId, $addressText, $lat, $lng, $addressDetail, $isDefault);
    echo writeLine($answer['created'], $answer['data']['id'], describeAddress($answer['data'])) . "\n";
    if (!$answer['created']) {
        fwrite(STDERR, "200: the record already had an address at this point; it comes back as stored, text unchanged.\n");
    }
    return 0;
}

/**
 * One change of an address — the API answers the address as it is after the change.
 * @param list<string> $args
 */
function changeAddressCommand(TpClient $client, array $args, string $line, bool $isDefault = false, ?bool $active = null): int
{
    $customerId = $args[0] ?? '';
    $addressId = $args[1] ?? '';
    if ($customerId === '' || $addressId === '') {
        return usage("$line <customer-uuid> <address-uuid>");
    }
    $answer = $client->updateCustomerAddress($customerId, $addressId, $isDefault, $active);
    echo 'updated   ' . $answer['data']['id'] . '  ' . describeAddress($answer['data']) . "\n";
    return 0;
}

if (getenv('TP_KEY_ID') === false || getenv('TP_KEY_ID') === '' || getenv('TP_SIGNING_SECRET') === false || getenv('TP_SIGNING_SECRET') === '') {
    fwrite(STDERR, "Missing credentials: copy .env.example to .env, paste your key id and signing secret (admin panel → Integrations), then run again.\n");
    exit(1);
}

$args = array_slice($argv, 1);
$follow = takeFlag($args, '--all');

try {
    $client = new TpClient(
        keyId: getenv('TP_KEY_ID') ?: '',
        signingSecret: getenv('TP_SIGNING_SECRET') ?: '',
        baseUrl: getenv('TP_BASE_URL') ?: 'https://api.tupaquete.net',
    );
    exit(match ($args[0] ?? null) {
        '--id' => showCommand($client, array_slice($args, 1)),
        '--create' => createCommand($client, array_slice($args, 1)),
        '--add-address' => addAddressCommand($client, array_slice($args, 1)),
        '--set-default' => changeAddressCommand($client, array_slice($args, 1), '--set-default', isDefault: true),
        '--deactivate' => changeAddressCommand($client, array_slice($args, 1), '--deactivate', active: false),
        '--reactivate' => changeAddressCommand($client, array_slice($args, 1), '--reactivate', active: true),
        default => listCommand($client, $args, $follow),
    });
} catch (ProblemDetailException $error) {
    fwrite(STDERR, 'API error ' . $error->status() . ' — ' . ($error->problem['title'] ?? '') . "\n");
    fwrite(STDERR, '  detail:     ' . ($error->problem['detail'] ?? '') . "\n");
    // A 422 names each refused field.
    foreach ($error->problem['errors'] ?? [] as $refused) {
        fwrite(STDERR, '  ' . ($refused['field'] ?? '') . ': ' . ($refused['message'] ?? '') . "\n");
    }
    fwrite(STDERR, '  request_id: ' . ($error->problem['request_id'] ?? 'n/a') . "\n");
    exit($error->status() === 404 ? 4 : 1);
} catch (Throwable $error) {
    fwrite(STDERR, "Request failed: {$error->getMessage()}\n");
    exit(1);
}
