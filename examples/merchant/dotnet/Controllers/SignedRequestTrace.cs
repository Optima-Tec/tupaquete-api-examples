// The upstream calls one browser request signed — scoped, so two browser requests never share it.
//
// It travels back as the x-tp-example-request header: base64 of the UTF-8 JSON array that the
// viewer decodes for its "Petición firmada" detail. The keys are written exactly as SignedRequest
// declares them (method, url, headers, signing_string — no camelCase), and the signature inside is
// already shortened by TpClient: the secret, and a replayable signature, never leave this server.

using System.Text.Encodings.Web;
using System.Text.Json;

namespace TuPaquete.Examples.Controllers;

public sealed class SignedRequestTrace
{
    public const string HeaderName = "x-tp-example-request";

    // Relaxed escaping writes "…" as itself, as the Node server does; the value is base64 anyway.
    private static readonly JsonSerializerOptions Json = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    private readonly List<SignedRequest> _requests = new();

    /// <summary>The observer handed to <see cref="TpClient.WithObserver"/>.</summary>
    public void Record(SignedRequest request) => _requests.Add(request);

    /// <summary>The header value: base64 of the UTF-8 JSON array of every call recorded so far.</summary>
    public string ToHeaderValue() => Convert.ToBase64String(JsonSerializer.SerializeToUtf8Bytes(_requests, Json));
}
