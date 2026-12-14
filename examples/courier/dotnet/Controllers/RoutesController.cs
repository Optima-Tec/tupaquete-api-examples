// API controller — proxies your routes, signing server-side.
//
// The browser's filters and cursor pass through untouched; only the signature is added
// here. Same shape as CustomersController: map it 1:1 into your own project.

using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class RoutesController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public RoutesController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>GET /v1/routes — a cursor only works under the filters it was issued with.</summary>
    [HttpGet("/api/routes")]
    public Task<IActionResult> List(
        [FromQuery] string? status, [FromQuery(Name = "driver_id")] string? driverId,
        [FromQuery(Name = "created_from")] string? createdFrom, [FromQuery(Name = "created_to")] string? createdTo,
        [FromQuery] string? cursor, [FromQuery] string? limit) =>
        _proxy.ForwardAsync(client => client.ListRoutesAsync(status, driverId, createdFrom, createdTo, cursor, limit));

    /// <summary>GET /v1/routes/{id} — stops in order, their actions and, while active, the driver's position.</summary>
    [HttpGet("/api/routes/{id}")]
    public Task<IActionResult> Get(string id) =>
        _proxy.ForwardAsync(client => client.GetRouteAsync(id));
}
