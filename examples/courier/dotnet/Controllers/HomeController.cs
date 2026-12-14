// Serves the tracking viewer UI at the site root.

using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

public sealed class HomeController : ControllerBase
{
    [HttpGet("/")]
    public IActionResult Index()
    {
        Response.Headers.CacheControl = "no-store";
        return PhysicalFile(
            Path.Combine(AppContext.BaseDirectory, "public", "index.html"),
            "text/html; charset=utf-8");
    }
}
