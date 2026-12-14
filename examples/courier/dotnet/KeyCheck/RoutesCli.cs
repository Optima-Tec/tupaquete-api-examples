// Your routes and drivers from the command line (courier keys, shipments:read).
//
//   dotnet run -- routes                             # the live routes (assigned, active), newest first
//   dotnet run -- routes --status completed,cancelled
//   dotnet run -- routes --driver <driver-uuid>      # one driver's routes (ids from --drivers)
//   dotnet run -- routes --all                       # follow the cursor to the end
//   dotnet run -- routes <route-uuid>                # one route: stops in order, actions, driver's position
//   dotnet run -- routes --drivers                   # your drivers, active first
//
// Exit codes: 0 = ok, 1 = usage/unexpected error, 4 = route not found.

using System.Text.Json;

namespace TuPaquete.Examples;

/// <summary>CLI mode — your routes (list, one with its stops) and your drivers.</summary>
internal static class RoutesCli
{
    public static async Task<int> RunAsync(TpClient client, string[] arguments)
    {
        var args = arguments.ToList();
        try
        {
            if (args.Contains("--drivers")) return await PrintDriversAsync(client);
            if (args.FirstOrDefault() is { } id && !id.StartsWith("--")) return await PrintRouteAsync(client, id);
            return await PrintRoutesAsync(client, args);
        }
        catch (ProblemDetailException error)
        {
            Console.Error.WriteLine($"API error {error.Status} — {error.Title}");
            Console.Error.WriteLine($"  detail:     {error.Detail}");
            Console.Error.WriteLine($"  request_id: {error.RequestId}");
            return error.Status == 404 ? 4 : 1;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine($"Request failed: {error.Message}");
            return 1;
        }
    }

    private static async Task<int> PrintRoutesAsync(TpClient client, List<string> args)
    {
        var follow = args.Remove("--all");
        var status = TakeOption(args, "--status");
        var driverId = TakeOption(args, "--driver");
        string? cursor = null;
        bool hasMore;
        do
        {
            // A cursor only works under the filters it was issued with: send the same ones every page.
            var page = await client.ListRoutesAsync(status: status, driverId: driverId, cursor: cursor);
            foreach (var route in page.GetProperty("data").EnumerateArray())
            {
                var driver = route.TryGetProperty("driver", out var d) && d.ValueKind == JsonValueKind.Object
                    ? Value(d, "name") : "(no driver)";
                Console.WriteLine($"{Value(route, "id")}  [{Value(route, "status")}]  {driver}"
                    + $"  {Value(route, "stops_done")}/{Value(route, "stops_total")} stops  created {Value(route, "created_at")}");
            }
            var meta = page.GetProperty("meta");
            hasMore = meta.TryGetProperty("has_more", out var more) && more.GetBoolean();
            cursor = Value(meta, "next_cursor");
        } while (follow && hasMore);
        if (hasMore && !follow)
        {
            Console.Error.WriteLine("… more routes: run again with --all");
        }
        return 0;
    }

    private static async Task<int> PrintRouteAsync(TpClient client, string id)
    {
        var data = (await client.GetRouteAsync(id)).GetProperty("data");
        var paused = Value(data, "paused_at") is { } since ? $" paused ({Value(data, "pause_reason")}) since {since}" : "";
        Console.WriteLine($"Route {Value(data, "id")} [{Value(data, "status")}]{paused}");
        var driver = data.TryGetProperty("driver", out var d) && d.ValueKind == JsonValueKind.Object ? Value(d, "name") : "(none)";
        Console.WriteLine($"  driver:  {driver}");
        Console.WriteLine($"  created: {Value(data, "created_at")}   started: {Value(data, "started_at") ?? "—"}"
            + $"   completed: {Value(data, "completed_at") ?? "—"}");
        // The position comes only while the route is active; freshness is the admin's live-map cut.
        if (data.TryGetProperty("position", out var p) && p.ValueKind == JsonValueKind.Object)
        {
            Console.WriteLine($"  position: {Value(p, "lat")}, {Value(p, "lng")}  {Value(p, "freshness")} (recorded {Value(p, "recorded_at")})");
        }
        Console.WriteLine("Stops:");
        foreach (var stop in data.GetProperty("stops").EnumerateArray())
        {
            Console.WriteLine(FormatStop(stop));
        }
        return 0;
    }

    private static async Task<int> PrintDriversAsync(TpClient client)
    {
        foreach (var driver in (await client.ListDriversAsync()).GetProperty("data").EnumerateArray())
        {
            var inactive = IsTrue(driver, "active") ? "" : "  (inactive)";
            Console.WriteLine($"{Value(driver, "id")}  {Value(driver, "name")}  {Value(driver, "vehicle_type")}{inactive}");
        }
        return 0;
    }

    private static string FormatStop(JsonElement stop)
    {
        var label = IsTrue(stop, "return_to_base") ? "return to branch" : $"#{Value(stop, "sequence")}";
        var flags = new[] { ("is_current", "current"), ("pod_required", "POD"), ("pin_required", "PIN") }
            .Where(f => IsTrue(stop, f.Item1)).Select(f => f.Item2).ToList();
        var flagText = flags.Count > 0 ? $"  ({string.Join(", ", flags)})" : "";
        var lines = new List<string> { $"  {label} [{Value(stop, "status")}] {Value(stop, "address_text")}{flagText}" };
        foreach (var action in stop.GetProperty("actions").EnumerateArray())
        {
            var when = Value(action, "completed_at")
                ?? (Value(action, "failure_reason") is { } reason ? $"failed: {reason}" : "pending");
            lines.Add($"      {Value(action, "type")} {Value(action, "tracking_number") ?? "—"} [{Value(action, "status")}] {when}");
        }
        return string.Join(Environment.NewLine, lines);
    }

    /// <summary>Take `--name value` out of <paramref name="args"/>; null when it is not there.</summary>
    private static string? TakeOption(List<string> args, string name)
    {
        var at = args.IndexOf(name);
        if (at == -1) return null;
        var value = args.ElementAtOrDefault(at + 1);
        args.RemoveRange(at, Math.Min(2, args.Count - at));
        return value;
    }

    private static bool IsTrue(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;

    /// <summary>A string or number field as text; null when it is missing or null.</summary>
    private static string? Value(JsonElement element, string name) =>
        !element.TryGetProperty(name, out var value) ? null : value.ValueKind switch
        {
            JsonValueKind.String => value.GetString(),
            JsonValueKind.Number => value.GetRawText(),
            _ => null,
        };
}
