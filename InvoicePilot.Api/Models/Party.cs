namespace InvoicePilot.Api.Models;

public class Party
{
    public string? Name { get; set; }
    public string? TaxId { get; set; }
    public string? RegistrationId { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? PostalCode { get; set; }
    public string? Country { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public List<BankAccount> BankAccounts { get; set; } = new();

    // Legacy single-string bank account — kept for backward compatibility with existing JSON store.
    public string? BankAccount { get; set; }
}
