namespace InvoicePilot.Api.Models;

public class InvoiceSummary
{
    public decimal? NetAmount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public decimal? ShippingAmount { get; set; }
    public decimal? AdditionalCharges { get; set; }
    public decimal? VatAmount { get; set; }
    public decimal? TotalAmount { get; set; }
    public decimal? PaidAmount { get; set; }
    public decimal? AmountDue { get; set; }
}
