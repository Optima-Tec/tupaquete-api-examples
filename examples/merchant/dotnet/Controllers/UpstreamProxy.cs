// The one place every controller goes through: sign the upstream calls of one browser request
// and hand the API's answer to the browser.
//
// problem+json from the API passes through with its own status; a transport failure becomes a
// 502 with a detail; a server without credentials answers 503 so the UI can walk the setup. Every
// answer that went upstream — success or error — also carries x-tp-example-request: how each call
// was signed, for the viewer's "Petición firmada" detail (see SignedRequestTrace).
//
// Registered as scoped in Program.cs: each browser request gets its own proxy, its own trace and
// its own observing copy of the client; the shared TpClient itself never changes.

using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

public sealed class UpstreamProxy
{
    private readonly TpClient? _client;
    private readonly SignedRequestTrace _trace;

    public UpstreamProxy(TpClientHolder holder, SignedRequestTrace trace)
    {
        _client = holder.Client?.WithObserver(trace.Record);
        _trace = trace;
    }

    /// <summary>Sign and forward one upstream call; its JSON answer reaches the browser with <paramref name="okStatus"/>.</summary>
    public Task<IActionResult> ForwardAsync(Func<TpClient, Task<JsonElement>> call, int okStatus = 200) =>
        ForwardWithStatusAsync(async client => (okStatus, await call(client)));

    /// <summary>
    /// Sign and forward one upstream call whose status carries meaning (201 created vs 200 already
    /// there): the API's own status and body reach the browser.
    /// </summary>
    public Task<IActionResult> ForwardWithStatusAsync(Func<TpClient, Task<(int Status, JsonElement Body)>> call) =>
        ExecuteAsync(async client =>
        {
            var (status, body) = await call(client);
            return new JsonResult(body) { StatusCode = status };
        });

    /// <summary>
    /// Sign and forward one upstream call that answers an HTML document (the printable label): it
    /// reaches the browser as text/html, never cached. Errors are still the API's problem+json.
    /// </summary>
    public Task<IActionResult> ForwardHtmlAsync(Func<TpClient, Task<string>> call) =>
        ExecuteAsync(async client => new NoStoreHtmlResult(await call(client)));

    /// <summary>The shared path: credentials check, upstream errors as JSON, and the trace header.</summary>
    private async Task<IActionResult> ExecuteAsync(Func<TpClient, Task<IActionResult>> call)
    {
        if (_client is null)
        {
            return new JsonResult(new { code = "not_configured", detail = "Server credentials not configured — see .env.example" })
            {
                StatusCode = 503,
            };
        }
        IActionResult answer;
        try
        {
            answer = await call(_client);
        }
        catch (ProblemDetailException error)
        {
            answer = new JsonResult(error.Problem) { StatusCode = error.Status == 0 ? 502 : error.Status };
        }
        catch (Exception error)
        {
            answer = new JsonResult(new { detail = $"Upstream request failed: {error.Message}" }) { StatusCode = 502 };
        }
        return new TracedResult(answer, _trace);
    }

    /// <summary>An HTML document the browser prints: text/html, and no cache may keep it.</summary>
    private sealed class NoStoreHtmlResult : IActionResult
    {
        private readonly string _html;

        public NoStoreHtmlResult(string html)
        {
            _html = html;
        }

        public Task ExecuteResultAsync(ActionContext context)
        {
            context.HttpContext.Response.Headers.CacheControl = "no-store";
            return new ContentResult { Content = _html, ContentType = "text/html; charset=utf-8", StatusCode = 200 }
                .ExecuteResultAsync(context);
        }
    }

    /// <summary>The answer, plus the trace header written just before it goes out.</summary>
    private sealed class TracedResult : IActionResult
    {
        private readonly IActionResult _answer;
        private readonly SignedRequestTrace _trace;

        public TracedResult(IActionResult answer, SignedRequestTrace trace)
        {
            _answer = answer;
            _trace = trace;
        }

        public Task ExecuteResultAsync(ActionContext context)
        {
            context.HttpContext.Response.Headers[SignedRequestTrace.HeaderName] = _trace.ToHeaderValue();
            return _answer.ExecuteResultAsync(context);
        }
    }
}
