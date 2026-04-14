namespace InvoicePilot.Api.Models;

public class JournalEntry
{
    public List<AccountingRecord> Debit { get; set; } = new();
    public List<AccountingRecord> Credit { get; set; } = new();
    public bool IsBalanced => Debit.Sum(d => d.Amount) == Credit.Sum(c => c.Amount);
}
