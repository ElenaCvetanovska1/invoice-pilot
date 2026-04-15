namespace InvoicePilot.Api.Models;

public class InvoiceItem
{
    public string? ItemCode { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal? Quantity { get; set; }
    public string? Unit { get; set; }
    public decimal? ProtectedPrice { get; set; }
    public decimal? DiscountPercent { get; set; }
    public decimal? PriceExVat { get; set; }
    public decimal? NetAmount { get; set; }
    public decimal? VatRate { get; set; }
    public decimal? VatAmount { get; set; }
    public decimal? PriceInclVat { get; set; }
    public decimal? TotalAmount { get; set; }
}
