// API controller — proxies your drivers (the route screen's driver filter), signing server-side.

using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class DriversController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public DriversController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>GET /v1/drivers — active first, then by name.</summary>
    [HttpGet("/api/drivers")]
    public Task<IActionResult> List() =>
        _proxy.ForwardAsync(client => client.ListDriversAsync());
}
