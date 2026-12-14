// API controller — the "Aprobar ruta" builder: available stops, preview and create, signing
// server-side.
//
// The builder's body — the driver, the stop ids and how the route ends — travels upstream as the
// browser built it; the API judges every stop against the key's branch, never this server. Same
// shape as ShipmentsController: map it 1:1 into your own project.
//
// Literal segments outrank parameters in attribute routing, so /api/routes/available-stops and
// /api/routes/preview never fall into RoutesController's /api/routes/{id}.

using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class RouteBuildingController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public RouteBuildingController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>GET /v1/routes/available-stops — the search, the planned stops and the cursor pass through.</summary>
    [HttpGet("/api/routes/available-stops")]
    public Task<IActionResult> AvailableStops(
        [FromQuery] string? q, [FromQuery] string? planned, [FromQuery] string? cursor, [FromQuery] string? limit) =>
        _proxy.ForwardAsync(client => client.ListAvailableStopsAsync(q, planned, cursor, limit));

    /// <summary>POST /v1/routes/preview — the optimizer's order, never saved.</summary>
    [HttpPost("/api/routes/preview")]
    [RequestSizeLimit(20_000)]
    public Task<IActionResult> Preview([FromBody] JsonElement body) =>
        body.ValueKind != JsonValueKind.Object
            ? Task.FromResult(ExpectedBody())
            : _proxy.ForwardAsync(client => client.PreviewRouteAsync(body));

    /// <summary>
    /// POST /v1/routes. The API's own status reaches the browser: 201 with the route, or the refusal
    /// as problem+json (409 stops_taken when another route took a stop a moment ago).
    /// </summary>
    [HttpPost("/api/routes")]
    [RequestSizeLimit(20_000)]
    public Task<IActionResult> Create([FromBody] JsonElement body)
    {
        if (body.ValueKind != JsonValueKind.Object)
        {
            return Task.FromResult(ExpectedBody());
        }
        return _proxy.ForwardWithStatusAsync(async client =>
        {
            var (created, answer) = await client.CreateRouteAsync(body);
            return (created ? 201 : 200, answer);
        });
    }

    private static IActionResult ExpectedBody() =>
        new JsonResult(new { detail = "Expected a JSON body with the driver and the stops" }) { StatusCode = 400 };
}
