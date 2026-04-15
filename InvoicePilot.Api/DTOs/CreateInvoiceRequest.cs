using System.Text.Json;
using InvoicePilot.Api.Models;

namespace InvoicePilot.Api.DTOs;

public class CreateInvoiceRequest
{
    public string CompanyId { get; set; } = string.Empty;
    public string Type { get; set; } = "incoming";
    public string InvoiceNumber { get; set; } = string.Empty;
    public string InvoiceDate { get; set; } = string.Empty;
    public string DueDate { get; set; } = string.Empty;
    public string? ServicePeriod { get; set; }
    public string? PlaceOfIssue { get; set; }
    public string Supplier { get; set; } = string.Empty;
    public string Customer { get; set; } = string.Empty;
    public Party? SupplierParty { get; set; }
    public Party? CustomerParty { get; set; }
    public List<InvoiceItem> Items { get; set; } = new();
    public InvoiceSummary? Summary { get; set; }
    public decimal NetAmount { get; set; }
    public decimal VatAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal VatRate { get; set; }
    public string Status { get; set; } = "unprocessed";
    public string? SupplierTaxId { get; set; }
    public string? SupplierBankAccount { get; set; }
    public string? PaymentMethod { get; set; }
    public string? Currency { get; set; }
    public Dictionary<string, JsonElement>? AdditionalFields { get; set; }
    public JournalEntry? JournalEntry { get; set; }
    public string? FileUrl { get; set; }
    public string? Notes { get; set; }
}
