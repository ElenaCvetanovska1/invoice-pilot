namespace InvoicePilot.Api.Models;

public class AccountingRecord
{
    public string Account { get; set; } = string.Empty;
    public string AccountName { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Description { get; set; } = string.Empty;
}
