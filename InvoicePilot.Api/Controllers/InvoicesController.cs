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
    private readonly IWebHostEnvironment _env;

    public InvoicesController(
        IInvoiceService service,
        ICompanyService companyService,
        ClaudeService claudeService,
        IWebHostEnvironment env)
    {
        _service = service;
        _companyService = companyService;
        _claudeService = claudeService;
        _env = env;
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
            var fileName = Path.GetFileName(invoice.FileUrl);
            var uploadsDir = DataPaths.GetUploadsDir(_env);
            var filePath = Path.Combine(uploadsDir, fileName);

            if (!System.IO.File.Exists(filePath))
            {
                var legacyPath = Path.Combine(_env.ContentRootPath, "wwwroot", "uploads", fileName);
                if (System.IO.File.Exists(legacyPath))
                    filePath = legacyPath;
                else
                    return BadRequest(new { message = $"File not found on disk at {filePath}" });
            }

            var bytes = await System.IO.File.ReadAllBytesAsync(filePath);
            var base64 = Convert.ToBase64String(bytes);

            var extension = Path.GetExtension(filePath).ToLowerInvariant();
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
