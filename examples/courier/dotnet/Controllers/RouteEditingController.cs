// API controller — editing a route from its detail, as the admin does: the stops still to visit and
// how the route ends, signing server-side.
//
// The browser's body — the version, the stops or the end, and the confirmations — travels upstream as
// it was built; the API judges the route, the stops and every confirmation against the key's branch,
// never this server. Same shape as RouteDriverController: map it 1:1 into your own project.
//
// PUT /api/routes/{id}/stops and /end have one more segment than RoutesController's GET
// /api/routes/{id}, so they never compete for a request.

using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class RouteEditingController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public RouteEditingController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>
    /// PUT /v1/routes/{id}/stops. The API's own answer reaches the browser: 200 with the route and its
    /// warnings, or the refusal as problem+json — the 422 questions of a route under way included.
    /// </summary>
    [HttpPut("/api/routes/{id}/stops")]
    public Task<IActionResult> Stops(string id, [FromBody] JsonElement body) =>
        HasVersion(body)
            ? _proxy.ForwardAsync(client => client.SetRouteStopsAsync(id, body))
            : Task.FromResult(MissingVersion());

    /// <summary>PUT /v1/routes/{id}/end. Read the answer's warnings to know whether the end asked for was applied.</summary>
    [HttpPut("/api/routes/{id}/end")]
    public Task<IActionResult> End(string id, [FromBody] JsonElement body) =>
        HasVersion(body)
            ? _proxy.ForwardAsync(client => client.SetRouteEndAsync(id, body))
            : Task.FromResult(MissingVersion());

    /// <summary>The body is a JSON object carrying the route's version as a number.</summary>
    private static bool HasVersion(JsonElement body) =>
        body.ValueKind == JsonValueKind.Object
        && body.TryGetProperty("version", out var value)
        && value.ValueKind == JsonValueKind.Number;

    private static IActionResult MissingVersion() =>
        new JsonResult(new { detail = "Expected a JSON body with the route's version" }) { StatusCode = 400 };
}
