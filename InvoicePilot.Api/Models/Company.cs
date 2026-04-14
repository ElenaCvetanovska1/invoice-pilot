namespace InvoicePilot.Api.Models;

public class Company
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Name { get; set; } = string.Empty;
    public string TaxId { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string BankAccount { get; set; } = string.Empty;
    public string BusinessType { get; set; } = "other";
    public string? AiContext { get; set; }
    public string CreatedAt { get; set; } = DateTime.UtcNow.ToString("o");
}
