using InvoicePilot.Api.DTOs;

namespace InvoicePilot.Api.Services;

public interface IInvoiceService
{
    IEnumerable<InvoiceDto> GetAll(string? companyId, string? type, string? status);
    InvoiceDto? GetById(string id);
    InvoiceDto Create(CreateInvoiceRequest request);
    InvoiceDto? Update(string id, CreateInvoiceRequest request);
    bool Delete(string id);
    InvoiceDto? Process(string id);
    InvoiceDto? UpdateFromClaude(string id, ClaudeInvoiceResult result);
}
