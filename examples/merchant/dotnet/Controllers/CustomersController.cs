// API controller — proxies the customers directory, signing server-side.
//
// The browser's filters pass through untouched; only the signature is added
// here, by the shared UpstreamProxy. Same shape as TrackingController: map it
// 1:1 into your own project.

using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;

namespace TuPaquete.Examples.Controllers;

[ApiController]
public sealed class CustomersController : ControllerBase
{
    private readonly UpstreamProxy _proxy;

    public CustomersController(UpstreamProxy proxy)
    {
        _proxy = proxy;
    }

    [HttpGet("/api/customers")]
    public Task<IActionResult> List(
        [FromQuery] string? q, [FromQuery] string? phone, [FromQuery] string? sort,
        [FromQuery] string? cursor, [FromQuery] string? limit,
        [FromQuery(Name = "include_inactive_addresses")] string? includeInactive) =>
        _proxy.ForwardAsync(client => client.ListCustomersAsync(q, phone, sort, cursor, limit, includeInactive == "true"));

    [HttpGet("/api/customers/{id}")]
    public Task<IActionResult> Get(string id, [FromQuery(Name = "include_inactive_addresses")] string? includeInactive) =>
        _proxy.ForwardAsync(client => client.GetCustomerAsync(id, includeInactive == "true"));

    /// <summary>
    /// POST /v1/customers. Only the fields of the form travel upstream — never a merchant or a
    /// tenant from the browser: the directory comes from the key. The API answers 201, or 409
    /// with existing_id when that name already exists on that number; both reach the browser.
    /// </summary>
    [HttpPost("/api/customers")]
    public Task<IActionResult> Create([FromBody] CreateCustomerRequest body) =>
        _proxy.ForwardAsync(client => client.CreateCustomerAsync(body.Name ?? "", body.Phone ?? "", body.Email), okStatus: 201);

    /// <summary>
    /// POST /v1/customers/{id}/addresses. The form's fields travel upstream and nothing else —
    /// the record's directory is checked by the API against the key. The API's own status
    /// reaches the browser: 201 for a new address, 200 when the record already had one there.
    /// </summary>
    [HttpPost("/api/customers/{id}/addresses")]
    public Task<IActionResult> AddAddress(string id, [FromBody] AddAddressRequest body)
    {
        // Numbers or nothing: a missing coordinate must never travel as 0 — (0, lng) is a real point.
        if (body.Location?.Lat is not { } lat || body.Location?.Lng is not { } lng)
        {
            return Task.FromResult<IActionResult>(new JsonResult(new { detail = "Expected a JSON body with address_text and location { lat, lng } as numbers" })
            {
                StatusCode = 400,
            });
        }
        return _proxy.ForwardWithStatusAsync(async client =>
        {
            var (created, answer) = await client.AddCustomerAddressAsync(
                id, body.AddressText ?? "", lat, lng, body.AddressDetail, body.IsDefault ?? false);
            return (created ? 201 : 200, answer);
        });
    }

    /// <summary>
    /// PATCH /v1/customers/{id}/addresses/{addressId}. One change per request — { is_default: true },
    /// { active: false } or { active: true } — and the API's own answer reaches the browser: 200 with the
    /// address, 409 when the change is refused (switching off the default, making a switched-off address
    /// the default), 404 when the address is not one of the record's.
    /// </summary>
    [HttpPatch("/api/customers/{id}/addresses/{addressId}")]
    public Task<IActionResult> UpdateAddress(string id, string addressId, [FromBody] UpdateAddressRequest body)
    {
        var oneChange = (body.IsDefault == true) != (body.Active is not null);
        if (!oneChange)
        {
            return Task.FromResult<IActionResult>(new JsonResult(new { detail = "Expected a JSON body with exactly one change: is_default true, active false, or active true" })
            {
                StatusCode = 400,
            });
        }
        return _proxy.ForwardAsync(client => client.UpdateCustomerAddressAsync(id, addressId, body.IsDefault == true, body.Active));
    }
}

/// <summary>The "Nuevo destinatario" form, as the viewer posts it.</summary>
public sealed record CreateCustomerRequest(
    [property: JsonPropertyName("name")] string? Name,
    [property: JsonPropertyName("phone")] string? Phone,
    [property: JsonPropertyName("email")] string? Email);

/// <summary>A point as the viewer posts it — nullable so a missing coordinate is told apart from 0.</summary>
public sealed record AddressLocation(
    [property: JsonPropertyName("lat")] double? Lat,
    [property: JsonPropertyName("lng")] double? Lng);

/// <summary>The "Nueva dirección" form, as the viewer posts it.</summary>
public sealed record AddAddressRequest(
    [property: JsonPropertyName("address_text")] string? AddressText,
    [property: JsonPropertyName("address_detail")] string? AddressDetail,
    [property: JsonPropertyName("location")] AddressLocation? Location,
    [property: JsonPropertyName("is_default")] bool? IsDefault);

/// <summary>One change of an address, as the viewer sends it: exactly one of the two.</summary>
public sealed record UpdateAddressRequest(
    [property: JsonPropertyName("is_default")] bool? IsDefault,
    [property: JsonPropertyName("active")] bool? Active);
