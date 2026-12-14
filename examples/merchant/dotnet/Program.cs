// tupaquete.net example — the local tracking viewer, plus the key-check commands.
//
//   cp .env.example .env               # then paste your credentials
//   dotnet run                         # viewer mode: http://localhost:4322
//
// With arguments the same app runs one key-check command and exits — a terminal check that your
// key works, not part of the web example (KeyCheck/README.md):
//
//   dotnet run -- YOUR-REFERENCE       # print a shipment's timeline (KeyCheck/TrackCli.cs)
//   dotnet run -- customers [QUERY]    # your customers (KeyCheck/CustomersCli.cs)
//   dotnet run -- branches             # the courier's branches (KeyCheck/BranchesCli.cs)
//
// In viewer mode the browser only ever talks to THIS server; the signing
// secret never leaves it. Follow the same pattern in your production
// integration: sign on your backend, never in client-side code.

using TuPaquete.Examples;
using TuPaquete.Examples.Controllers;

// Tiny .env loader (current directory) — real environment variables take precedence.
if (File.Exists(".env"))
{
    foreach (var rawLine in File.ReadAllLines(".env"))
    {
        var line = rawLine.Trim();
        if (line.Length == 0 || line.StartsWith('#') || !line.Contains('=')) continue;
        var parts = line.Split('=', 2);
        var name = parts[0].Trim();
        if (Environment.GetEnvironmentVariable(name) is null)
        {
            Environment.SetEnvironmentVariable(name, parts[1].Trim());
        }
    }
}

TpClient? client = null;
try
{
    client = new TpClient(
        keyId: Environment.GetEnvironmentVariable("TP_KEY_ID"),
        signingSecret: Environment.GetEnvironmentVariable("TP_SIGNING_SECRET"),
        baseUrl: Environment.GetEnvironmentVariable("TP_BASE_URL"));
}
catch (ArgumentException)
{
    // Credentials missing — the viewer walks the user through the setup.
}

if (args.Length > 0)
{
    if (client is null)
    {
        Console.Error.WriteLine("Missing credentials: copy .env.example to .env, paste your key id and signing secret (admin panel → Integrations), then run again.");
        return 1;
    }
    return args[0] switch
    {
        "customers" => await CustomersCli.RunAsync(client, args[1..]),
        "branches" => await BranchesCli.RunAsync(client),
        _ => await TrackCli.TrackAsync(client, args[0]),
    };
}
return Viewer.Run(client);

/// <summary>
/// Viewer mode — ASP.NET Core with MVC-style controllers (modern .NET, not
/// .NET Framework). The signing client is registered for dependency
/// injection; every API controller reaches it through the per-request
/// <c>Controllers/UpstreamProxy</c>, which also reports how each call was
/// signed. The UI is served by <c>Controllers/HomeController</c>.
/// </summary>
internal static class Viewer
{
    public static int Run(TpClient? client)
    {
        var port = Environment.GetEnvironmentVariable("PORT") ?? "4322";
        var builder = WebApplication.CreateBuilder();
        // Bind to localhost only unless the standard ASPNETCORE_URLS is set.
        if (Environment.GetEnvironmentVariable("ASPNETCORE_URLS") is null)
        {
            builder.WebHost.UseUrls($"http://localhost:{port}");
        }

        builder.Services.AddSingleton(new TpClientHolder(client));
        // Per browser request: its own trace of signed calls and its own observing client copy.
        builder.Services.AddScoped<SignedRequestTrace>();
        builder.Services.AddScoped<UpstreamProxy>();
        builder.Services.AddControllers();

        var app = builder.Build();
        app.MapControllers();
        // The demos this server implements — the UI shows one entry per name, and lights
        // "New customer" and "Add address" only when the server can forward those POSTs.
        app.MapGet("/api/status", (TpClientHolder holder) =>
            // merchant: this merchant's name (TP_MERCHANT_NAME), for the viewer's title. Optional.
            Results.Json(new { configured = holder.Client is not null, demos = new[] { "track", "customers", "customers:create", "customers:addresses:create", "customers:addresses:update", "shipments:create", "shipments", "shipments:label", "branches" }, merchant = string.IsNullOrEmpty(Environment.GetEnvironmentVariable("TP_MERCHANT_NAME")) ? null : Environment.GetEnvironmentVariable("TP_MERCHANT_NAME") }));

        Console.WriteLine($"Tracking viewer ready on http://localhost:{port}");
        if (client is null)
        {
            Console.WriteLine("⚠ No credentials found: copy .env.example to .env, paste your key id and signing secret, and restart. The UI will walk you through it.");
        }
        app.Run();
        return 0;
    }
}

/// <summary>Wraps the (possibly unconfigured) signing client for DI.</summary>
public sealed record TpClientHolder(TpClient? Client);
