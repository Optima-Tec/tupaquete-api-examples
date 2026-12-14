// API controller — proxies your shipments and their labels, signing server-side.
//
// The reads behind the "Envíos" screen, kept apart from ShipmentsController (which only creates):
// the browser's filters and cursor pass through untouched, and the label comes as data (JSON) or
// as the courier's printable document (HTML). Same shape as RoutesController: map it 1:1 into
// your own project.

using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class ShipmentReadsController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public ShipmentReadsController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>GET /v1/shipments — a cursor only works under the filters it was issued with.</summary>
    [HttpGet("/api/shipments")]
    public Task<IActionResult> List(
        [FromQuery] string? status,
        [FromQuery(Name = "created_from")] string? createdFrom, [FromQuery(Name = "created_to")] string? createdTo,
        [FromQuery] string? q, [FromQuery] string? cursor, [FromQuery] string? limit) =>
        _proxy.ForwardAsync(client => client.ListShipmentsAsync(status, createdFrom, createdTo, q, cursor, limit));

    /// <summary>
    /// GET /v1/shipments/{tracking_number}/label — <c>?format=html</c> answers the printable label as
    /// text/html; anything else, the label's data as JSON.
    /// </summary>
    [HttpGet("/api/shipments/{trackingNumber}/label")]
    public Task<IActionResult> Label(string trackingNumber, [FromQuery] string? format) =>
        format == "html"
            ? _proxy.ForwardHtmlAsync(client => client.GetShipmentLabelHtmlAsync(trackingNumber))
            : _proxy.ForwardAsync(client => client.GetShipmentLabelAsync(trackingNumber));
}
