// API controller — creates shipments, signing server-side.
//
// The wizard's body travels upstream as the browser built it — the API decides the merchant and
// the branch from the key, never from this server. Same shape as CustomersController: map it 1:1
// into your own project.

using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class ShipmentsController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public ShipmentsController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>
    /// POST /v1/shipments. The API's own status reaches the browser: 201 with the tracking number,
    /// or the refusal as problem+json (409 when the order_ref was already used).
    /// </summary>
    [HttpPost("/api/shipments")]
    [RequestSizeLimit(20_000)]
    public Task<IActionResult> Create([FromBody] JsonElement body)
    {
        if (body.ValueKind != JsonValueKind.Object)
        {
            return Task.FromResult<IActionResult>(new JsonResult(new { detail = "Expected a JSON body with the shipment" })
            {
                StatusCode = 400,
            });
        }
        return _proxy.ForwardWithStatusAsync(async client =>
        {
            var (created, answer) = await client.CreateShipmentAsync(body);
            return (created ? 201 : 200, answer);
        });
    }
}
