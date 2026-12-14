// Key check — is my key working? Print a shipment's tracking timeline from the terminal.
//
//   dotnet run -- YOUR-REFERENCE
//
// Exit codes: 0 = found, 1 = usage/unexpected error, 4 = not found. Not part of the web example:
// see README.md in this folder.

using System.Text.Json;

namespace TuPaquete.Examples;

/// <summary>Key check — print a shipment's tracking timeline.</summary>
internal static class TrackCli
{
    public static async Task<int> TrackAsync(TpClient client, string reference)
    {
        try
        {
            var envelope = await client.TrackAsync(reference);
            var data = envelope.GetProperty("data");

            Console.WriteLine($"Shipment {Text(data, "external_ref")}");
            if (Text(data, "tracking_number") is { } trackingNumber)
            {
                Console.WriteLine($"  tracking: {trackingNumber}");
            }
            Console.WriteLine($"  status:   {Text(data, "status")}");
            Console.WriteLine($"  service:  {Text(data, "service_type")}   priority: {Text(data, "priority")}");
            Console.WriteLine($"  created:  {Text(data, "created_at")}   updated: {Text(data, "updated_at")}");
            Console.WriteLine("Timeline:");
            var index = 1;
            foreach (var stop in data.GetProperty("stops").EnumerateArray())
            {
                Console.WriteLine(FormatStop(stop, index++));
            }
            return 0;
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

    private static string FormatStop(JsonElement stop, int index)
    {
        var when = Text(stop, "completed_at") ?? "pending";
        var windowStart = Text(stop, "window_start");
        var window = windowStart is null ? "" : $" (window {windowStart} -> {Text(stop, "window_end")})";
        var failureReason = Text(stop, "failure_reason");
        var failure = failureReason is null ? "" : $" — reason: {failureReason}";
        return $"  {index}. [{Text(stop, "status")}] {Text(stop, "type")} @ {Text(stop, "address_text")}"
            + $" — {when}{window}{failure}";
    }

    private static string? Text(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;
}
