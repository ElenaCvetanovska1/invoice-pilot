using InvoicePilot.Api.DTOs;
using InvoicePilot.Api.Models;

namespace InvoicePilot.Api.Services;

public class InvoiceService : IInvoiceService
{
    private readonly List<Invoice> _invoices;
    private readonly JsonStore<Invoice> _store;
    private readonly object _lock = new();

    public InvoiceService(IWebHostEnvironment env)
    {
        var dataDir = DataPaths.GetDataDir(env);
        _store = new JsonStore<Invoice>(Path.Combine(dataDir, "invoices.json"));
        if (_store.Exists())
        {
            _invoices = _store.Load();
        }
        else
        {
            _invoices = new List<Invoice>();
            Seed();
            _store.Save(_invoices);
        }
    }

    private void Persist() => _store.Save(_invoices);

    public IEnumerable<InvoiceDto> GetAll(string? companyId, string? type, string? status)
    {
        var query = _invoices.AsEnumerable();
        if (!string.IsNullOrWhiteSpace(companyId))
            query = query.Where(i => i.CompanyId == companyId);
        if (!string.IsNullOrWhiteSpace(type))
            query = query.Where(i => i.Type == type);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(i => i.Status == status);
        return query.Select(ToDto);
    }

    public InvoiceDto? GetById(string id)
    {
        var invoice = _invoices.FirstOrDefault(i => i.Id == id);
        return invoice is null ? null : ToDto(invoice);
    }

    public InvoiceDto Create(CreateInvoiceRequest request)
    {
        var invoice = new Invoice
        {
            CompanyId = request.CompanyId,
            Type = request.Type,
            InvoiceNumber = request.InvoiceNumber,
            InvoiceDate = request.InvoiceDate,
            DueDate = request.DueDate,
            Supplier = request.Supplier,
            Customer = request.Customer,
            Items = request.Items,
            NetAmount = request.NetAmount,
            VatAmount = request.VatAmount,
            TotalAmount = request.TotalAmount,
            VatRate = request.VatRate,
            Status = request.Status,
            FileUrl = request.FileUrl,
            Notes = request.Notes,
        };
        lock (_lock)
        {
            _invoices.Add(invoice);
            Persist();
        }
        return ToDto(invoice);
    }

    public InvoiceDto? Update(string id, CreateInvoiceRequest request)
    {
        lock (_lock)
        {
            var invoice = _invoices.FirstOrDefault(i => i.Id == id);
            if (invoice is null) return null;
            invoice.CompanyId = request.CompanyId;
            invoice.Type = request.Type;
            invoice.InvoiceNumber = request.InvoiceNumber;
            invoice.InvoiceDate = request.InvoiceDate;
            invoice.DueDate = request.DueDate;
            invoice.Supplier = request.Supplier;
            invoice.Customer = request.Customer;
            invoice.Items = request.Items;
            invoice.NetAmount = request.NetAmount;
            invoice.VatAmount = request.VatAmount;
            invoice.TotalAmount = request.TotalAmount;
            invoice.VatRate = request.VatRate;
            invoice.Status = request.Status;
            invoice.FileUrl = request.FileUrl;
            invoice.Notes = request.Notes;
            Persist();
            return ToDto(invoice);
        }
    }

    public bool Delete(string id)
    {
        lock (_lock)
        {
            var invoice = _invoices.FirstOrDefault(i => i.Id == id);
            if (invoice is null) return false;
            _invoices.Remove(invoice);
            Persist();
            return true;
        }
    }

    public InvoiceDto? Process(string id)
    {
        lock (_lock)
        {
            var invoice = _invoices.FirstOrDefault(i => i.Id == id);
            if (invoice is null) return null;
            invoice.Status = "processed";
            invoice.JournalEntry = BuildJournalEntry(invoice);
            Persist();
            return ToDto(invoice);
        }
    }

    public InvoiceDto? UpdateFromClaude(string id, ClaudeInvoiceResult result)
    {
        lock (_lock)
        {
            return UpdateFromClaudeCore(id, result);
        }
    }

    private InvoiceDto? UpdateFromClaudeCore(string id, ClaudeInvoiceResult result)
    {
        var invoice = _invoices.FirstOrDefault(i => i.Id == id);
        if (invoice is null) return null;

        if (!string.IsNullOrWhiteSpace(result.InvoiceNumber))
            invoice.InvoiceNumber = result.InvoiceNumber!;
        if (!string.IsNullOrWhiteSpace(result.InvoiceDate))
            invoice.InvoiceDate = result.InvoiceDate!;
        if (!string.IsNullOrWhiteSpace(result.DueDate))
            invoice.DueDate = result.DueDate!;
        if (!string.IsNullOrWhiteSpace(result.Supplier))
            invoice.Supplier = result.Supplier!;
        if (!string.IsNullOrWhiteSpace(result.Customer))
            invoice.Customer = result.Customer!;
        if (!string.IsNullOrWhiteSpace(result.Notes))
            invoice.Notes = result.Notes;

        invoice.NetAmount = result.NetAmount ?? 0m;
        invoice.VatAmount = result.VatAmount ?? 0m;
        invoice.TotalAmount = result.TotalAmount ?? 0m;
        invoice.VatRate = result.VatRate ?? 0m;

        if (!string.IsNullOrWhiteSpace(result.SupplierTaxId))
            invoice.SupplierTaxId = result.SupplierTaxId;
        if (!string.IsNullOrWhiteSpace(result.SupplierBankAccount))
            invoice.SupplierBankAccount = result.SupplierBankAccount;
        if (!string.IsNullOrWhiteSpace(result.PaymentMethod))
            invoice.PaymentMethod = result.PaymentMethod;
        if (!string.IsNullOrWhiteSpace(result.Currency))
            invoice.Currency = result.Currency;

        invoice.Items = result.Items.Select(item => new InvoiceItem
        {
            Description = item.Description ?? string.Empty,
            Quantity = item.Quantity ?? 0m,
            Unit = item.Unit ?? string.Empty,
            PriceExVat = item.PriceExVat ?? 0m,
            VatRate = item.VatRate ?? 0m,
            VatAmount = item.VatAmount ?? 0m,
            TotalAmount = item.TotalAmount ?? 0m,
        }).ToList();

        invoice.Status = "processed";
        invoice.JournalEntry = BuildJournalEntry(invoice);
        Persist();

        return ToDto(invoice);
    }

    private static JournalEntry BuildJournalEntry(Invoice invoice)
    {
        if (invoice.Type == "incoming")
        {
            return new JournalEntry
            {
                Debit =
                {
                    new AccountingRecord
                    {
                        Account = "400",
                        AccountName = "Набавки",
                        Amount = invoice.NetAmount,
                        Description = $"Набавка по фактура {invoice.InvoiceNumber}",
                    },
                    new AccountingRecord
                    {
                        Account = "270",
                        AccountName = "ДДВ во влезни фактури",
                        Amount = invoice.VatAmount,
                        Description = $"ДДВ {invoice.VatRate}%",
                    },
                },
                Credit =
                {
                    new AccountingRecord
                    {
                        Account = "430",
                        AccountName = "Добавувачи",
                        Amount = invoice.TotalAmount,
                        Description = $"Обврска кон {invoice.Supplier}",
                    },
                },
            };
        }

        return new JournalEntry
        {
            Debit =
            {
                new AccountingRecord
                {
                    Account = "120",
                    AccountName = "Купувачи",
                    Amount = invoice.TotalAmount,
                    Description = $"Побарување од {invoice.Customer}",
                },
            },
            Credit =
            {
                new AccountingRecord
                {
                    Account = "600",
                    AccountName = "Приходи од продажба",
                    Amount = invoice.NetAmount,
                    Description = $"Продажба по фактура {invoice.InvoiceNumber}",
                },
                new AccountingRecord
                {
                    Account = "470",
                    AccountName = "ДДВ во излезни фактури",
                    Amount = invoice.VatAmount,
                    Description = $"ДДВ {invoice.VatRate}%",
                },
            },
        };
    }

    private static InvoiceDto ToDto(Invoice i) => new()
    {
        Id = i.Id,
        CompanyId = i.CompanyId,
        Type = i.Type,
        InvoiceNumber = i.InvoiceNumber,
        InvoiceDate = i.InvoiceDate,
        DueDate = i.DueDate,
        Supplier = i.Supplier,
        Customer = i.Customer,
        Items = i.Items,
        NetAmount = i.NetAmount,
        VatAmount = i.VatAmount,
        TotalAmount = i.TotalAmount,
        VatRate = i.VatRate,
        Status = i.Status,
        SupplierTaxId = i.SupplierTaxId,
        SupplierBankAccount = i.SupplierBankAccount,
        PaymentMethod = i.PaymentMethod,
        Currency = i.Currency,
        JournalEntry = i.JournalEntry,
        FileUrl = i.FileUrl,
        Notes = i.Notes,
        CreatedAt = i.CreatedAt,
    };

    private void Seed()
    {
        _invoices.Add(new Invoice
        {
            Id = "i1",
            CompanyId = "c1",
            Type = "incoming",
            InvoiceNumber = "F-2026-00042",
            InvoiceDate = "2026-02-12",
            DueDate = "2026-03-12",
            Supplier = "Комерц Импекс ДОО",
            Customer = "Blameja Uvoz-Izvoz DOOEL",
            Items = new List<InvoiceItem>
            {
                new()
                {
                    Description = "Канцелариски материјали",
                    Quantity = 10,
                    Unit = "парче",
                    PriceExVat = 2000m,
                    VatRate = 18m,
                    VatAmount = 3600m,
                    TotalAmount = 23600m,
                },
            },
            NetAmount = 20000m,
            VatAmount = 3600m,
            TotalAmount = 23600m,
            VatRate = 18m,
            Status = "unprocessed",
        });
        _invoices.Add(new Invoice
        {
            Id = "i2",
            CompanyId = "c1",
            Type = "outgoing",
            InvoiceNumber = "F-2026-00101",
            InvoiceDate = "2026-02-18",
            DueDate = "2026-03-18",
            Supplier = "Blameja Uvoz-Izvoz DOOEL",
            Customer = "Пеликан ДООЕЛ",
            Items = new List<InvoiceItem>
            {
                new()
                {
                    Description = "Продажба на стоки",
                    Quantity = 5,
                    Unit = "парче",
                    PriceExVat = 4000m,
                    VatRate = 18m,
                    VatAmount = 3600m,
                    TotalAmount = 23600m,
                },
            },
            NetAmount = 20000m,
            VatAmount = 3600m,
            TotalAmount = 23600m,
            VatRate = 18m,
            Status = "processed",
        });
        _invoices.Add(new Invoice
        {
            Id = "i3",
            CompanyId = "c2",
            Type = "incoming",
            InvoiceNumber = "SK-2026-0007",
            InvoiceDate = "2026-03-02",
            DueDate = "2026-04-01",
            Supplier = "Македонски Телеком АД",
            Customer = "Скопје Трејд ДОО",
            Items = new List<InvoiceItem>
            {
                new()
                {
                    Description = "Интернет услуги",
                    Quantity = 1,
                    Unit = "месец",
                    PriceExVat = 3500m,
                    VatRate = 18m,
                    VatAmount = 630m,
                    TotalAmount = 4130m,
                },
            },
            NetAmount = 3500m,
            VatAmount = 630m,
            TotalAmount = 4130m,
            VatRate = 18m,
            Status = "paid",
        });
        _invoices.Add(new Invoice
        {
            Id = "i4",
            CompanyId = "c3",
            Type = "outgoing",
            InvoiceNumber = "OH-2026-0025",
            InvoiceDate = "2026-03-15",
            DueDate = "2026-04-15",
            Supplier = "Охрид Услуги ДООЕЛ",
            Customer = "Хотел Белви",
            Items = new List<InvoiceItem>
            {
                new()
                {
                    Description = "Консалтинг услуги",
                    Quantity = 20,
                    Unit = "час",
                    PriceExVat = 1500m,
                    VatRate = 18m,
                    VatAmount = 5400m,
                    TotalAmount = 35400m,
                },
            },
            NetAmount = 30000m,
            VatAmount = 5400m,
            TotalAmount = 35400m,
            VatRate = 18m,
            Status = "unprocessed",
        });
        _invoices.Add(new Invoice
        {
            Id = "i5",
            CompanyId = "c2",
            Type = "outgoing",
            InvoiceNumber = "SK-2026-0102",
            InvoiceDate = "2026-04-01",
            DueDate = "2026-05-01",
            Supplier = "Скопје Трејд ДОО",
            Customer = "Винарија Тиквеш",
            Items = new List<InvoiceItem>
            {
                new()
                {
                    Description = "Амбалажа",
                    Quantity = 200,
                    Unit = "парче",
                    PriceExVat = 50m,
                    VatRate = 18m,
                    VatAmount = 1800m,
                    TotalAmount = 11800m,
                },
            },
            NetAmount = 10000m,
            VatAmount = 1800m,
            TotalAmount = 11800m,
            VatRate = 18m,
            Status = "unprocessed",
        });
    }
}
