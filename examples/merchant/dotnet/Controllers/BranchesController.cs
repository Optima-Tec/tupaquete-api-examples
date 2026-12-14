// API controller — proxies the courier's branches (the shipment wizard's branch picker),
// signing server-side.

using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class BranchesController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public BranchesController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    /// <summary>GET /v1/branches — active first, then by name; a shipment names one by slug or id.</summary>
    [HttpGet("/api/branches")]
    public Task<IActionResult> List() =>
        _proxy.ForwardAsync(client => client.ListBranchesAsync());
}
