using InvoicePilot.Api.DTOs;
using InvoicePilot.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace InvoicePilot.Api.Controllers;

[ApiController]
[Route("api/invoices")]
public class InvoicesController : ControllerBase
{
    private readonly IInvoiceService _service;
    private readonly ICompanyService _companyService;
    private readonly ClaudeService _claudeService;
    private readonly IHttpClientFactory _httpClientFactory;

    public InvoicesController(
        IInvoiceService service,
        ICompanyService companyService,
        ClaudeService claudeService,
        IHttpClientFactory httpClientFactory)
    {
        _service = service;
        _companyService = companyService;
        _claudeService = claudeService;
        _httpClientFactory = httpClientFactory;
    }

    [HttpGet]
    public ActionResult<IEnumerable<InvoiceDto>> GetAll(
        [FromQuery] string? companyId,
        [FromQuery] string? type,
        [FromQuery] string? status)
    {
        return Ok(_service.GetAll(companyId, type, status));
    }

    [HttpGet("{id}")]
    public ActionResult<InvoiceDto> GetById(string id)
    {
        var invoice = _service.GetById(id);
        return invoice is null ? NotFound() : Ok(invoice);
    }

    [HttpPost]
    public ActionResult<InvoiceDto> Create([FromBody] CreateInvoiceRequest request)
    {
        var created = _service.Create(request);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id}")]
    public ActionResult<InvoiceDto> Update(string id, [FromBody] CreateInvoiceRequest request)
    {
        var updated = _service.Update(id, request);
        return updated is null ? NotFound() : Ok(updated);
    }

    [HttpDelete("{id}")]
    public IActionResult Delete(string id)
    {
        return _service.Delete(id) ? NoContent() : NotFound();
    }

    [HttpPost("{id}/process")]
    public async Task<ActionResult<InvoiceDto>> Process(string id)
    {
        var invoice = _service.GetById(id);
        if (invoice is null)
            return NotFound();

        if (string.IsNullOrWhiteSpace(invoice.FileUrl))
            return BadRequest(new { message = "No file attached" });

        try
        {
            var fileUrl = invoice.FileUrl.StartsWith("http", StringComparison.OrdinalIgnoreCase)
                ? invoice.FileUrl
                : $"{Request.Scheme}://{Request.Host}{(invoice.FileUrl.StartsWith('/') ? "" : "/")}{invoice.FileUrl}";

            byte[] bytes;
            try
            {
                var httpClient = _httpClientFactory.CreateClient();
                using var response = await httpClient.GetAsync(fileUrl);
                if (!response.IsSuccessStatusCode)
                    return BadRequest(new { message = $"Failed to download file from {fileUrl} (status {(int)response.StatusCode})" });

                bytes = await response.Content.ReadAsByteArrayAsync();
            }
            catch (Exception downloadEx)
            {
                return BadRequest(new { message = $"Could not download file: {downloadEx.Message}" });
            }

            var base64 = Convert.ToBase64String(bytes);

            var extension = Path.GetExtension(new Uri(fileUrl).AbsolutePath).ToLowerInvariant();
            var mimeType = extension switch
            {
                ".pdf" => "application/pdf",
                ".png" => "image/png",
                ".jpg" or ".jpeg" => "image/jpeg",
                ".webp" => "image/webp",
                _ => "image/jpeg",
            };

            var company = _companyService.GetById(invoice.CompanyId);
            var result = await _claudeService.ExtractInvoiceDataAsync(base64, mimeType, company?.AiContext);
            var updated = _service.UpdateFromClaude(id, result);

            return updated is null ? NotFound() : Ok(updated);
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = ex.Message });
        }
    }
}
