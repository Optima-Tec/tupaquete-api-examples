// Your end customers from the command line: list, search, read one — and write.
//
//   dotnet run -- customers                          # the directory, A to Z (first page)
//   dotnet run -- customers ana                      # name or phone containing "ana"
//   dotnet run -- customers +50688881234             # every record on that exact number
//   dotnet run -- customers --id <uuid>              # one record with its addresses
//       #   --inactive           list the switched-off addresses too
//   dotnet run -- customers --all                    # follow the cursor to the end
//
//   dotnet run -- customers --create "Ana Rojas" "8888 1234"
//       # a new record, or the one already on file (409): prints its id either way
//       #   --email <address>    optional
//       #   --merchant <uuid>    courier keys only: create it for one of your merchants
//       #                        (a merchant key's directory comes from the key itself)
//   dotnet run -- customers --add-address <uuid> "Casa, Escazú" 9.918 -84.135
//       # an address at that point (lat lng), or the one the record already has there (200)
//       #   --detail "Portón negro"   optional directions for the courier
//       #   --default                 make it the record's default (the first one always is)
//   dotnet run -- customers --set-default <customer-uuid> <address-uuid>   # make it the default
//   dotnet run -- customers --deactivate  <customer-uuid> <address-uuid>   # switch it off (not the default: 409)
//   dotnet run -- customers --reactivate  <customer-uuid> <address-uuid>   # switch it back on
//
// Exit codes: 0 = ok (a write that created, or found it already on file),
// 1 = usage/unexpected error, 4 = record not found.

using System.Globalization;
using System.Text.Json;

namespace TuPaquete.Examples;

/// <summary>CLI mode — your end customers: list, search, read one, create one, add an address.</summary>
internal static class CustomersCli
{
    // This example's country. The API never assumes one: `phone` must be E.164 as
    // stored, so the conversion of what the operator types happens HERE.
    private const string DefaultCountry = "506";

    public static async Task<int> RunAsync(TpClient client, string[] arguments)
    {
        var args = arguments.ToList();
        var follow = TakeFlag(args, "--all");
        try
        {
            return args.FirstOrDefault() switch
            {
                "--id" => await ShowAsync(client, args.Skip(1).ToList()),
                "--create" => await CreateAsync(client, args.Skip(1).ToList()),
                "--add-address" => await AddAddressAsync(client, args.Skip(1).ToList()),
                "--set-default" => await ChangeAddressAsync(client, args.Skip(1).ToList(), "--set-default", isDefault: true),
                "--deactivate" => await ChangeAddressAsync(client, args.Skip(1).ToList(), "--deactivate", active: false),
                "--reactivate" => await ChangeAddressAsync(client, args.Skip(1).ToList(), "--reactivate", active: true),
                _ => await ListAsync(client, args, follow),
            };
        }
        catch (ProblemDetailException error)
        {
            Console.Error.WriteLine($"API error {error.Status} — {error.Title}");
            Console.Error.WriteLine($"  detail:     {error.Detail}");
            // A 422 names each refused field.
            if (error.Problem.TryGetProperty("errors", out var refused) && refused.ValueKind == JsonValueKind.Array)
            {
                foreach (var field in refused.EnumerateArray())
                {
                    Console.Error.WriteLine($"  {Text(field, "field")}: {Text(field, "message")}");
                }
            }
            Console.Error.WriteLine($"  request_id: {error.RequestId}");
            return error.Status == 404 ? 4 : 1;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine($"Request failed: {error.Message}");
            return 1;
        }
    }

    private static async Task<int> ListAsync(TpClient client, List<string> args, bool follow)
    {
        var (q, phone) = args.Count == 0 ? (null, null) : FiltersFor(string.Join(' ', args));
        string? cursor = null;
        bool hasMore;
        do
        {
            var page = await client.ListCustomersAsync(q: q, phone: phone, sort: "name", cursor: cursor, limit: "50");
            foreach (var record in page.GetProperty("data").EnumerateArray())
            {
                Console.WriteLine(FormatRecord(record));
            }
            var meta = page.GetProperty("meta");
            hasMore = meta.TryGetProperty("has_more", out var more) && more.GetBoolean();
            cursor = Text(meta, "next_cursor");
        } while (follow && hasMore);
        if (cursor is not null && !follow)
        {
            Console.Error.WriteLine("… more records: run again with --all");
        }
        return 0;
    }

    private static async Task<int> ShowAsync(TpClient client, List<string> args)
    {
        var includeInactive = TakeFlag(args, "--inactive");
        if (args.Count == 0) return Usage("--id <uuid> [--inactive]");
        var record = (await client.GetCustomerAsync(args[0], includeInactive)).GetProperty("data");
        Console.WriteLine(FormatRecord(record));
        foreach (var address in record.GetProperty("addresses").EnumerateArray())
        {
            Console.WriteLine($"  - {DescribeAddress(address)}");
        }
        return 0;
    }

    private static async Task<int> CreateAsync(TpClient client, List<string> args)
    {
        var email = TakeOption(args, "--email");
        var merchantId = TakeOption(args, "--merchant");
        var name = args.ElementAtOrDefault(0);
        var phone = args.Count > 1 ? ToE164(args[1]) : null;
        if (string.IsNullOrEmpty(name) || phone is null)
        {
            return Usage("--create \"<name>\" <phone> [--email <address>] [--merchant <uuid>]");
        }
        try
        {
            var record = (await client.CreateCustomerAsync(name, phone, email, merchantId)).GetProperty("data");
            Console.WriteLine(ResultLine(true, Text(record, "id"), $"{Text(record, "name")}  {Text(record, "phone")}"));
        }
        catch (ProblemDetailException error) when (error.Status == 409)
        {
            // That name is already on that number: the record is on file, so reuse it instead
            // of creating a second one. This is also what makes a retry after a timeout safe.
            Console.WriteLine(ResultLine(false, Text(error.Problem, "existing_id"), $"{name}  {phone}"));
            Console.Error.WriteLine("409: that name is already on that number, so this is the record on file.");
        }
        return 0;
    }

    private static async Task<int> AddAddressAsync(TpClient client, List<string> args)
    {
        var addressDetail = TakeOption(args, "--detail");
        var isDefault = TakeFlag(args, "--default");
        var customerId = args.ElementAtOrDefault(0);
        var addressText = args.ElementAtOrDefault(1);
        var lat = Coordinate(args.ElementAtOrDefault(2));
        var lng = Coordinate(args.ElementAtOrDefault(3));
        if (string.IsNullOrEmpty(customerId) || string.IsNullOrEmpty(addressText) || lat is null || lng is null)
        {
            return Usage("--add-address <uuid> \"<address>\" <lat> <lng> [--detail \"<directions>\"] [--default]");
        }
        // The API does not geocode: the point comes from your side (a map pin, your own geocoder).
        var (created, body) = await client.AddCustomerAddressAsync(
            customerId, addressText, lat.Value, lng.Value, addressDetail, isDefault);
        var address = body.GetProperty("data");
        Console.WriteLine(ResultLine(created, Text(address, "id"), DescribeAddress(address)));
        if (!created)
        {
            Console.Error.WriteLine("200: the record already had an address at this point; it comes back as stored, text unchanged.");
        }
        return 0;
    }

    /// <summary>One change of an address — the API answers the address as it is after the change.</summary>
    private static async Task<int> ChangeAddressAsync(TpClient client, List<string> args, string line, bool isDefault = false, bool? active = null)
    {
        var customerId = args.ElementAtOrDefault(0);
        var addressId = args.ElementAtOrDefault(1);
        if (string.IsNullOrEmpty(customerId) || string.IsNullOrEmpty(addressId))
        {
            return Usage($"{line} <customer-uuid> <address-uuid>");
        }
        var address = (await client.UpdateCustomerAddressAsync(customerId, addressId, isDefault, active)).GetProperty("data");
        Console.WriteLine($"updated   {Text(address, "id")}  {DescribeAddress(address)}");
        return 0;
    }

    /// <summary>What the operator typed as a phone → E.164 with this example's country; null when it is not a phone.</summary>
    private static string? ToE164(string text)
    {
        var digits = new string(text.Where(char.IsDigit).ToArray());
        var phoneLike = text.All(c => char.IsDigit(c) || " +-().".Contains(c));
        if (digits.Length < 7 || !phoneLike) return null;
        var hasCountry = text.StartsWith('+') || (digits.Length > 8 && digits.StartsWith(DefaultCountry));
        return hasCountry ? "+" + digits : "+" + DefaultCountry + digits;
    }

    /// <summary>A full phone → exact `phone`; anything else → substring `q`.</summary>
    private static (string? Q, string? Phone) FiltersFor(string text) =>
        ToE164(text) is { } phone ? (null, phone) : (text, null);

    /// <summary>A coordinate as typed → a number; null when it is not one ("", "9,9", "north").</summary>
    private static double? Coordinate(string? text) =>
        double.TryParse(text, NumberStyles.Float, CultureInfo.InvariantCulture, out var value) && double.IsFinite(value)
            ? value : null;

    /// <summary>Take `--name value` out of <paramref name="args"/>; null when it is not there.</summary>
    private static string? TakeOption(List<string> args, string name)
    {
        var at = args.IndexOf(name);
        if (at == -1) return null;
        var value = args.ElementAtOrDefault(at + 1);
        args.RemoveRange(at, Math.Min(2, args.Count - at));
        return value;
    }

    /// <summary>Take a bare `--flag` out of <paramref name="args"/>; true when it was there.</summary>
    private static bool TakeFlag(List<string> args, string name) => args.Remove(name);

    private static int Usage(string line)
    {
        Console.Error.WriteLine($"Usage: dotnet run -- customers {line}");
        return 1;
    }

    private static string FormatRecord(JsonElement record)
    {
        var shipments = record.GetProperty("shipments");
        var counts = $"recibe {shipments.GetProperty("received").GetInt32()}";
        var sent = shipments.GetProperty("sent").GetInt32();
        if (sent > 0) counts += $" · envía {sent}";
        var merchant = record.TryGetProperty("merchant", out var m) && m.ValueKind == JsonValueKind.Object
            ? Text(m, "name") ?? "walk-in" : "walk-in";
        string where = "(no default address)";
        foreach (var address in record.GetProperty("addresses").EnumerateArray())
        {
            if (address.GetProperty("is_default").GetBoolean()) where = Text(address, "address_text") ?? where;
        }
        return $"{Text(record, "name"),-28} {Text(record, "phone") ?? "-",-15} {counts,-24} {merchant,-18} {where}";
    }

    private static string DescribeAddress(JsonElement address)
    {
        var off = address.TryGetProperty("active", out var active) && active.ValueKind == JsonValueKind.False;
        var flag = (address.GetProperty("is_default").GetBoolean() ? " [default]" : "") + (off ? " [off]" : "");
        var where = address.TryGetProperty("location", out var loc) && loc.ValueKind == JsonValueKind.Object
            ? $" ({loc.GetProperty("lat").GetDouble()}, {loc.GetProperty("lng").GetDouble()})" : " (no location)";
        var district = address.TryGetProperty("district", out var d) && d.ValueKind == JsonValueKind.Object
            ? $" — {Text(d, "name")}, {Text(d, "canton")}" : "";
        var detail = Text(address, "address_detail") is { } det ? $" — {det}" : "";
        return $"{Text(address, "address_text")}{flag}{detail}{district}{where}";
    }

    /// <summary>One result line of a write: `created` or `existing`, then the id — easy to read back in a shell.</summary>
    private static string ResultLine(bool created, string? id, string text) =>
        $"{(created ? "created " : "existing")}  {id}  {text}";

    private static string? Text(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;
}
