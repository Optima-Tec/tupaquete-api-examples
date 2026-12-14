// API controller — proxies tracking lookups, signing server-side.
//
// Classic ASP.NET Core controller style (modern .NET, not .NET Framework):
// the signing proxy arrives via constructor injection, registered per request
// in Program.cs around the singleton TpClient. Map this 1:1 into your own
// MVC/Web API project.

using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class TrackingController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public TrackingController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    [HttpGet("/api/track")]
    public Task<IActionResult> Track([FromQuery(Name = "ref")] string? reference)
    {
        if (string.IsNullOrEmpty(reference))
        {
            return Task.FromResult<IActionResult>(new JsonResult(new { detail = "Missing ?ref= parameter" }) { StatusCode = 400 });
        }
        return _proxy.ForwardAsync(client => client.TrackAsync(reference));
    }
}
