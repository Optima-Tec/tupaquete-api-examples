// tupaquete.net API client — .NET 8, no external packages.
//
// Every request is authenticated with an HMAC-SHA256 signature computed over:
//
//   METHOD \n PATH+QUERY \n TIMESTAMP_MS \n SHA256_HEX(BODY)
//
// and sent in three headers: x-tp-key-id, x-tp-timestamp, x-tp-signature.
// The server rejects timestamps outside a ±5 minute window (anti-replay),
// so make sure the client machine's clock is NTP-synced.
//
// Errors follow RFC 9457 (application/problem+json) and are thrown as
// ProblemDetailException so callers can branch on Status and the body.

using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace TuPaquete.Examples;

/// <summary>
/// How one request was signed, as <see cref="TpClient.WithObserver"/> reports it. The signature in
/// <see cref="Headers"/> is shortened to its first 12 hex characters: shown whole, it could replay
/// the same call for 5 minutes. The JSON names are the wire names, never camelCased.
/// </summary>
public sealed record SignedRequest(
    [property: JsonPropertyName("method")] string Method,
    [property: JsonPropertyName("url")] string Url,
    [property: JsonPropertyName("headers")] IReadOnlyDictionary<string, string> Headers,
    [property: JsonPropertyName("signing_string")] string SigningString);

/// <summary>Thrown for any non-2xx response. Carries the RFC 9457 problem body.</summary>
public sealed class ProblemDetailException : Exception
{
    public JsonElement Problem { get; }

    public int Status => GetString("status") is { } s && int.TryParse(s, out var n) ? n
        : Problem.TryGetProperty("status", out var raw) && raw.ValueKind == JsonValueKind.Number
            ? raw.GetInt32() : 0;

    public string Title => GetString("title") ?? "";
    public string Detail => GetString("detail") ?? "";
    public string RequestId => GetString("request_id") ?? "n/a";

    public ProblemDetailException(JsonElement problem)
        : base(problem.GetRawText())
    {
        Problem = problem.Clone();
    }

    private string? GetString(string name) =>
        Problem.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;
}

public sealed class TpClient
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(30) };

    private readonly string _keyId;
    private readonly string _signingSecret;
    private readonly string _baseUrl;
    private readonly Action<SignedRequest>? _observer;

    /// <param name="keyId">API key id (admin panel → Integrations).</param>
    /// <param name="signingSecret">Signing secret — shown ONCE at key creation.</param>
    /// <param name="baseUrl">API origin, defaults to production.</param>
    public TpClient(string? keyId, string? signingSecret, string? baseUrl = null)
    {
        if (string.IsNullOrEmpty(keyId) || string.IsNullOrEmpty(signingSecret))
        {
            throw new ArgumentException("keyId and signingSecret are required — see .env.example");
        }
        _keyId = keyId;
        _signingSecret = signingSecret;
        _baseUrl = (baseUrl ?? "https://api.tupaquete.net").TrimEnd('/');
    }

    private TpClient(TpClient source, Action<SignedRequest> observer)
    {
        _keyId = source._keyId;
        _signingSecret = source._signingSecret;
        _baseUrl = source._baseUrl;
        _observer = observer;
    }

    /// <summary>
    /// A copy of this client that reports every request it signs to <paramref name="observer"/> — the
    /// viewer's server uses it to show the browser how each call was built. This instance is left
    /// untouched, so a shared client can hand one copy to each request. Your integration does not need it.
    /// </summary>
    public TpClient WithObserver(Action<SignedRequest> observer) => new(this, observer);

    /// <summary>Sign, send and parse the JSON answer. Retries once on 429 honoring Retry-After.</summary>
    public async Task<JsonElement> RequestAsync(HttpMethod method, string pathAndQuery, string body = "") =>
        (await SendAsync(method, pathAndQuery, body)).Body;

    /// <summary>
    /// Sign and send a request; answers the status and the body of a 2xx — for the calls whose
    /// status carries meaning (201 created vs 200 already there) — and throws
    /// ProblemDetailException for anything else. Retries once on 429 honoring Retry-After.
    /// </summary>
    public async Task<(int Status, JsonElement Body)> SendAsync(
        HttpMethod method, string pathAndQuery, string body = "", bool retryOn429 = true)
    {
        var (status, payload) = await SendRawAsync(method, pathAndQuery, body, retryOn429);
        using var document = JsonDocument.Parse(payload);
        return (status, document.RootElement.Clone());
    }

    /// <summary>
    /// Sign and send a request; answers the status and the body of a 2xx as text — for the few
    /// answers that are not JSON (the printable label) — and throws ProblemDetailException for
    /// anything else. Retries once on 429 honoring Retry-After.
    /// </summary>
    private async Task<(int Status, string Payload)> SendRawAsync(
        HttpMethod method, string pathAndQuery, string body, bool retryOn429)
    {
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds().ToString();
        var bodyHash = HexLower(SHA256.HashData(Encoding.UTF8.GetBytes(body)));
        var signingString = $"{method.Method}\n{pathAndQuery}\n{timestamp}\n{bodyHash}";
        var signature = HexLower(HMACSHA256.HashData(
            Encoding.UTF8.GetBytes(_signingSecret), Encoding.UTF8.GetBytes(signingString)));

        // Tell an observer (the viewer's server) how the call was signed. The signature goes out
        // shortened: shown whole, it could replay this same call for 5 minutes.
        _observer?.Invoke(new SignedRequest(
            method.Method,
            _baseUrl + pathAndQuery,
            new Dictionary<string, string>
            {
                ["x-tp-key-id"] = _keyId,
                ["x-tp-timestamp"] = timestamp,
                ["x-tp-signature"] = signature[..12] + "…",
            },
            signingString));

        using var request = new HttpRequestMessage(method, _baseUrl + pathAndQuery);
        request.Headers.Add("x-tp-key-id", _keyId);
        request.Headers.Add("x-tp-timestamp", timestamp);
        request.Headers.Add("x-tp-signature", signature);
        // Identify your integration: requests without a User-Agent (HttpClient's
        // default) can be rejected by the edge's bot protection.
        request.Headers.Add("User-Agent", "tupaquete-example/1.0 (dotnet)");
        if (body.Length > 0)
        {
            request.Content = new StringContent(body, Encoding.UTF8, "application/json");
        }

        using var response = await Http.SendAsync(request);

        if ((int)response.StatusCode == 429 && retryOn429)
        {
            await Task.Delay(response.Headers.RetryAfter?.Delta ?? TimeSpan.FromSeconds(1));
            // Re-sign on retry: the timestamp must be fresh.
            return await SendRawAsync(method, pathAndQuery, body, retryOn429: false);
        }

        var payload = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
        {
            throw new ProblemDetailException(ParseProblem(payload, response));
        }
        return ((int)response.StatusCode, payload);
    }

    /// <summary>
    /// Track a shipment by the reference you supplied when it was created.
    /// Returns { data: TrackingResponse, meta } — see the live API reference.
    /// </summary>
    public Task<JsonElement> TrackAsync(string externalRef) =>
        RequestAsync(HttpMethod.Get, "/v1/track/" + Uri.EscapeDataString(externalRef));

    /// <summary>
    /// One page of your end customers with their active addresses and shipment counts.
    /// <paramref name="q"/> is a substring search on name or phone; <paramref name="phone"/>
    /// an exact E.164 match (every record on that number — identity is phone + name);
    /// <paramref name="sort"/> is "name" (A to Z, the admin's order) or "created_at"
    /// (oldest first, the default); <paramref name="cursor"/> comes from meta.next_cursor.
    /// Returns { data: Customer[], meta: { count, has_more, next_cursor } }.
    /// </summary>
    public Task<JsonElement> ListCustomersAsync(
        string? q = null, string? phone = null, string? sort = null, string? cursor = null, string? limit = null,
        bool includeInactive = false)
    {
        // `includeInactive` adds the addresses that were switched off (after the active ones, active: false).
        var pairs = new (string Name, string? Value)[]
        {
            ("q", q), ("sort", sort), ("phone", phone), ("cursor", cursor), ("limit", limit),
            ("include_inactive_addresses", includeInactive ? "true" : null),
        };
        var query = string.Join("&", pairs
            .Where(p => !string.IsNullOrEmpty(p.Value))
            .Select(p => $"{p.Name}={Uri.EscapeDataString(p.Value!)}"));
        // The query string is part of the signature: sign exactly what you send.
        return RequestAsync(HttpMethod.Get, "/v1/customers" + (query.Length == 0 ? "" : "?" + query));
    }

    /// <summary>One customer with its active addresses; 404 problem+json outside your scope.</summary>
    /// <summary>
    /// One customer with its active addresses; 404 problem+json outside your scope. <paramref name="includeInactive"/>
    /// lists the switched-off addresses too, after the active ones — the ones you can switch back on with
    /// <see cref="UpdateCustomerAddressAsync"/>.
    /// </summary>
    public Task<JsonElement> GetCustomerAsync(string id, bool includeInactive = false) =>
        RequestAsync(HttpMethod.Get, "/v1/customers/" + Uri.EscapeDataString(id) + (includeInactive ? "?include_inactive_addresses=true" : ""));

    /// <summary>
    /// Change one address of a customer (needs customers:write) — ONE change per call, each a whole
    /// state, so the call is safe to repeat: <c>isDefault: true</c> makes it the record's default (the
    /// previous one is cleared); <c>active: false</c> switches it off — it leaves the reads unless asked
    /// for and is no longer offered for new shipments; nothing is deleted; <c>active: true</c> switches
    /// it back on (it takes the default only if the record has none). 409 problem+json when the address
    /// is the record's default and you switch it off (make another one the default first), or when a
    /// switched-off address is asked to be the default. 404 when the address is not one of the record's,
    /// or was replaced by a correction. Returns { data: CustomerAddress, meta }.
    /// </summary>
    public Task<JsonElement> UpdateCustomerAddressAsync(string customerId, string addressId, bool isDefault = false, bool? active = null)
    {
        var fields = isDefault
            ? new Dictionary<string, object> { ["is_default"] = true }
            : new Dictionary<string, object> { ["active"] = active ?? false };
        var path = "/v1/customers/" + Uri.EscapeDataString(customerId) + "/addresses/" + Uri.EscapeDataString(addressId);
        return RequestAsync(HttpMethod.Patch, path, JsonSerializer.Serialize(fields));
    }

    /// <summary>
    /// Create an end customer (needs the customers:write scope). <paramref name="phone"/> is
    /// required, strict E.164. The directory comes from YOUR KEY, never from the body: a
    /// merchant key creates in its own; a courier key creates a walk-in, or passes
    /// <paramref name="merchantId"/> to create on behalf of one of its merchants. Same phone +
    /// same name as a live record answers 409 with existing_id — reuse that record instead of
    /// creating another, which also makes this call safe to retry. The JSON body is part of the
    /// signature: sign exactly the bytes you send.
    /// </summary>
    public Task<JsonElement> CreateCustomerAsync(string name, string phone, string? email = null, string? merchantId = null)
    {
        var fields = new Dictionary<string, object> { ["name"] = name, ["phone"] = phone };
        if (!string.IsNullOrEmpty(email)) fields["email"] = email;
        if (!string.IsNullOrEmpty(merchantId)) fields["merchant_id"] = merchantId;
        return RequestAsync(HttpMethod.Post, "/v1/customers", JsonSerializer.Serialize(fields));
    }

    /// <summary>
    /// Add an address to one of your end customers (needs customers:write). The point is
    /// REQUIRED — the API does not geocode, so capture it on your side (a map pin, your own
    /// geocoder). One address per point: a point the record already has answers 200 with the
    /// stored address (its text is never rewritten) instead of a duplicate, which also makes
    /// this call safe to retry; a new one answers 201. <paramref name="isDefault"/> makes it the
    /// record's default; the first address of a record is its default anyway.
    /// Returns Created (the 201) and the { data: CustomerAddress, meta } body.
    /// </summary>
    public async Task<(bool Created, JsonElement Body)> AddCustomerAddressAsync(
        string customerId, string addressText, double lat, double lng, string? addressDetail = null, bool isDefault = false)
    {
        var fields = new Dictionary<string, object>
        {
            ["address_text"] = addressText,
            ["location"] = new Dictionary<string, double> { ["lat"] = lat, ["lng"] = lng },
        };
        if (!string.IsNullOrEmpty(addressDetail)) fields["address_detail"] = addressDetail;
        if (isDefault) fields["is_default"] = true;
        var (status, body) = await SendAsync(
            HttpMethod.Post, "/v1/customers/" + Uri.EscapeDataString(customerId) + "/addresses",
            JsonSerializer.Serialize(fields));
        return (status == 201, body);
    }

    /// <summary>
    /// The courier's branches (merchant keys only), active first then by name — each
    /// { id, slug, name, timezone, active }. A shipment names the branch it leaves from (or
    /// arrives at, for a pickup) by its slug or id.
    /// </summary>
    public Task<JsonElement> ListBranchesAsync() =>
        RequestAsync(HttpMethod.Get, "/v1/branches");

    /// <summary>
    /// Your shipments, newest first (shipments:read AND customers:read — each carries the person's
    /// name and phone). A merchant key reads its merchant's, a courier key its branch's, whoever
    /// created them. <paramref name="status"/> is a comma list (assigned, in_transit, at_branch,
    /// delivered, failed, return_pending, returned, cancelled); <paramref name="createdFrom"/>
    /// (inclusive) and <paramref name="createdTo"/> (exclusive) are ISO instants WITH an offset;
    /// <paramref name="q"/> is a tracking number or your order_ref, exact. <paramref name="cursor"/>
    /// comes from meta.next_cursor and only works under the same filters it was issued with.
    /// Returns { data: Shipment[], meta: { count, has_more, next_cursor } }.
    /// </summary>
    public Task<JsonElement> ListShipmentsAsync(
        string? status = null, string? createdFrom = null, string? createdTo = null, string? q = null,
        string? cursor = null, string? limit = null)
    {
        var pairs = new (string Name, string? Value)[]
        {
            ("status", status), ("created_from", createdFrom), ("created_to", createdTo),
            ("q", q), ("cursor", cursor), ("limit", limit),
        };
        var query = string.Join("&", pairs
            .Where(p => !string.IsNullOrEmpty(p.Value))
            .Select(p => $"{p.Name}={Uri.EscapeDataString(p.Value!)}"));
        // The query string is part of the signature: sign exactly what you send.
        return RequestAsync(HttpMethod.Get, "/v1/shipments" + (query.Length == 0 ? "" : "?" + query));
    }

    /// <summary>
    /// One shipment's label data, by tracking number: the shipment, the QR's content (the URL the
    /// courier's scanner reads — send it to your printer's own QR command) and the QR as SVG, the
    /// courier's name and the support phone. Everything to lay out your own label. A shipment out of
    /// your key's reach is a 404 problem+json, like one that does not exist.
    /// </summary>
    public Task<JsonElement> GetShipmentLabelAsync(string trackingNumber) =>
        RequestAsync(HttpMethod.Get, "/v1/shipments/" + Uri.EscapeDataString(trackingNumber) + "/label");

    /// <summary>
    /// The courier's printable label (80 mm thermal, Spanish), as an HTML document ready for a
    /// browser's print dialog. One request per label: mind the 60-a-minute limit. Errors are still
    /// problem+json, thrown as ProblemDetailException.
    /// </summary>
    public async Task<string> GetShipmentLabelHtmlAsync(string trackingNumber) =>
        (await SendRawAsync(
            HttpMethod.Get, "/v1/shipments/" + Uri.EscapeDataString(trackingNumber) + "/label?format=html",
            body: "", retryOn429: true)).Payload;

    /// <summary>
    /// Create a shipment (needs shipments:write). <c>order_ref</c> is required and unique within your
    /// key's namespace: the same one again answers 409 with the shipment already created (its
    /// tracking_number), so a retry never creates a second one. The person comes by
    /// <c>customer_id</c> (+ optional <c>address_id</c>) or inline (name, E.164 phone, address_text +
    /// location, or request_location: true). A merchant key's shipments are its own merchant's — never
    /// send merchant_id with one; a courier key files under its own branch. The PIN is never returned.
    /// <paramref name="shipment"/> travels exactly as given — its text is part of the signature.
    /// Returns Created (the 201) and the { data, meta } body.
    /// </summary>
    public async Task<(bool Created, JsonElement Body)> CreateShipmentAsync(JsonElement shipment)
    {
        var (status, body) = await SendAsync(HttpMethod.Post, "/v1/shipments", shipment.GetRawText());
        return (status == 201, body);
    }

    private static string HexLower(byte[] bytes) => Convert.ToHexString(bytes).ToLowerInvariant();

    private static JsonElement ParseProblem(string payload, HttpResponseMessage response)
    {
        try
        {
            using var document = JsonDocument.Parse(payload);
            return document.RootElement.Clone();
        }
        catch (JsonException)
        {
            // Non-JSON error (e.g. an edge/WAF block page): synthesize one.
            var truncated = payload.Length > 200 ? payload[..200] : payload;
            using var fallback = JsonDocument.Parse(JsonSerializer.Serialize(new
            {
                status = (int)response.StatusCode,
                title = response.ReasonPhrase ?? "Error",
                detail = truncated,
            }));
            return fallback.RootElement.Clone();
        }
    }
}
