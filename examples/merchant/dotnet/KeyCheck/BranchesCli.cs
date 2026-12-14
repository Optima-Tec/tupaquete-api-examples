// The courier's branches from the command line (merchant keys only).
// A shipment names the branch it leaves from (or arrives at, for a pickup) by its slug or id.
//
//   dotnet run -- branches
//
// Exit codes: 0 = ok, 1 = usage/unexpected error.

using System.Text.Json;

namespace TuPaquete.Examples;

/// <summary>CLI mode — the branches a shipment can leave from.</summary>
internal static class BranchesCli
{
    public static async Task<int> RunAsync(TpClient client)
    {
        try
        {
            foreach (var branch in (await client.ListBranchesAsync()).GetProperty("data").EnumerateArray())
            {
                var inactive = branch.TryGetProperty("active", out var active) && active.ValueKind == JsonValueKind.True
                    ? "" : "  inactive";
                Console.WriteLine($"{Text(branch, "slug"),-16} {Text(branch, "name")}  ({Text(branch, "timezone")}){inactive}  {Text(branch, "id")}");
            }
            return 0;
        }
        catch (ProblemDetailException error)
        {
            Console.Error.WriteLine($"API error {error.Status} — {error.Title}");
            Console.Error.WriteLine($"  detail:     {error.Detail}");
            Console.Error.WriteLine($"  request_id: {error.RequestId}");
            return 1;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine($"Request failed: {error.Message}");
            return 1;
        }
    }

    private static string? Text(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;
}
