// API controller — "Cambiar conductor": hands a route that has not started to another driver,
// signing server-side.
//
// Only the driver id travels upstream; the API judges the route and the driver against the key's
// branch, never this server. Same shape as RouteBuildingController: map it 1:1 into your own
// project.
//
// PUT /api/routes/{id}/driver has one more segment than RoutesController's GET /api/routes/{id},
// so the two never compete for a request.

using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class RouteDriverController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public RouteDriverController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>
    /// PUT /v1/routes/{id}/driver. The API's own answer reaches the browser: 200 with the route, or the
    /// refusal as problem+json (409 route_not_assignable once the route has started or closed, 422
    /// driver_not_found or driver_inactive).
    /// </summary>
    [HttpPut("/api/routes/{id}/driver")]
    public Task<IActionResult> Change(string id, [FromBody] JsonElement body)
    {
        var driverId = DriverIdOf(body);
        if (driverId is null)
        {
            return Task.FromResult<IActionResult>(
                new JsonResult(new { detail = "Expected a JSON body with driver_id" }) { StatusCode = 400 });
        }
        return _proxy.ForwardAsync(client => client.ChangeRouteDriverAsync(id, driverId));
    }

    /// <summary>The body's <c>driver_id</c> when it is a JSON object carrying one as a string; otherwise null.</summary>
    private static string? DriverIdOf(JsonElement body) =>
        body.ValueKind == JsonValueKind.Object
        && body.TryGetProperty("driver_id", out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
