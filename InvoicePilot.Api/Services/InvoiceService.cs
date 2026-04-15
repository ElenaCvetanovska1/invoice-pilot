using System.Text.Json;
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
            ServicePeriod = request.ServicePeriod,
            PlaceOfIssue = request.PlaceOfIssue,
            Supplier = request.Supplier,
            Customer = request.Customer,
            SupplierParty = request.SupplierParty ?? new Party { Name = request.Supplier },
            CustomerParty = request.CustomerParty ?? new Party { Name = request.Customer },
            Items = request.Items,
            Summary = request.Summary ?? new InvoiceSummary
            {
                NetAmount = request.NetAmount,
                VatAmount = request.VatAmount,
                TotalAmount = request.TotalAmount,
            },
            NetAmount = request.NetAmount,
            VatAmount = request.VatAmount,
            TotalAmount = request.TotalAmount,
            VatRate = request.VatRate,
            Status = request.Status,
            SupplierTaxId = request.SupplierTaxId,
            SupplierBankAccount = request.SupplierBankAccount,
            PaymentMethod = request.PaymentMethod,
            Currency = request.Currency,
            AdditionalFields = request.AdditionalFields ?? new(),
            JournalEntry = request.JournalEntry,
            FileUrl = request.FileUrl,
            Notes = request.Notes,
        };

        SyncLegacyTotals(invoice);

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
            invoice.ServicePeriod = request.ServicePeriod;
            invoice.PlaceOfIssue = request.PlaceOfIssue;
            invoice.Supplier = request.Supplier;
            invoice.Customer = request.Customer;

            if (request.SupplierParty is not null) invoice.SupplierParty = request.SupplierParty;
            if (request.CustomerParty is not null) invoice.CustomerParty = request.CustomerParty;

            invoice.Items = request.Items;

            if (request.Summary is not null) invoice.Summary = request.Summary;

            invoice.NetAmount = request.NetAmount;
            invoice.VatAmount = request.VatAmount;
            invoice.TotalAmount = request.TotalAmount;
            invoice.VatRate = request.VatRate;
            invoice.Status = request.Status;
            invoice.SupplierTaxId = request.SupplierTaxId;
            invoice.SupplierBankAccount = request.SupplierBankAccount;
            invoice.PaymentMethod = request.PaymentMethod;
            invoice.Currency = request.Currency;

            if (request.AdditionalFields is not null)
                invoice.AdditionalFields = request.AdditionalFields;

            invoice.JournalEntry = request.JournalEntry;
            invoice.FileUrl = request.FileUrl;
            invoice.Notes = request.Notes;

            SyncLegacyTotals(invoice);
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
        if (!string.IsNullOrWhiteSpace(result.ServicePeriod))
            invoice.ServicePeriod = result.ServicePeriod;
        if (!string.IsNullOrWhiteSpace(result.PlaceOfIssue))
            invoice.PlaceOfIssue = result.PlaceOfIssue;
        if (!string.IsNullOrWhiteSpace(result.Supplier))
            invoice.Supplier = result.Supplier!;
        if (!string.IsNullOrWhiteSpace(result.Customer))
            invoice.Customer = result.Customer!;
        if (!string.IsNullOrWhiteSpace(result.Notes))
            invoice.Notes = result.Notes;

        if (!string.IsNullOrWhiteSpace(result.PaymentMethod))
            invoice.PaymentMethod = result.PaymentMethod;
        if (!string.IsNullOrWhiteSpace(result.Currency))
            invoice.Currency = result.Currency;

        if (result.SupplierParty is not null)
        {
            invoice.SupplierParty = MapParty(result.SupplierParty, fallbackName: invoice.Supplier);
            invoice.SupplierTaxId = invoice.SupplierParty.TaxId ?? invoice.SupplierTaxId;
            invoice.SupplierBankAccount = invoice.SupplierParty.BankAccounts.FirstOrDefault()?.AccountNumber ?? invoice.SupplierBankAccount;
        }
        else
        {
            invoice.SupplierParty.Name ??= invoice.Supplier;
            invoice.SupplierParty.TaxId ??= invoice.SupplierTaxId;
        }

        if (result.CustomerParty is not null)
        {
            invoice.CustomerParty = MapParty(result.CustomerParty, fallbackName: invoice.Customer);
        }
        else
        {
            invoice.CustomerParty.Name ??= invoice.Customer;
        }

        if (result.Summary is not null)
        {
            invoice.Summary = new InvoiceSummary
            {
                NetAmount = result.Summary.NetAmount,
                DiscountAmount = result.Summary.DiscountAmount,
                ShippingAmount = result.Summary.ShippingAmount,
                AdditionalCharges = result.Summary.AdditionalCharges,
                VatAmount = result.Summary.VatAmount,
                TotalAmount = result.Summary.TotalAmount,
                PaidAmount = result.Summary.PaidAmount,
                AmountDue = result.Summary.AmountDue,
            };
        }

        if (result.AdditionalFields is not null && result.AdditionalFields.Count > 0)
        {
            invoice.AdditionalFields = result.AdditionalFields
                .Where(kv => !string.IsNullOrWhiteSpace(kv.Key) && !IsEmptyJsonValue(kv.Value))
                .ToDictionary(kv => kv.Key, kv => kv.Value);
        }

        invoice.Items = result.Items.Select(item => new InvoiceItem
        {
            ItemCode = item.ItemCode,
            Description = item.Description ?? string.Empty,
            Quantity = item.Quantity,
            Unit = item.Unit,
            ProtectedPrice = item.ProtectedPrice,
            DiscountPercent = item.DiscountPercent,
            PriceExVat = item.PriceExVat,
            NetAmount = item.NetAmount,
            VatRate = item.VatRate,
            VatAmount = item.VatAmount,
            PriceInclVat = item.PriceInclVat,
            TotalAmount = item.TotalAmount,
        }).ToList();

        SyncLegacyTotals(invoice);
        invoice.Status = "processed";
        invoice.JournalEntry = BuildJournalEntry(invoice);
        Persist();

        return ToDto(invoice);
    }

    private static bool IsEmptyJsonValue(JsonElement value)
    {
        return value.ValueKind switch
        {
            JsonValueKind.Null => true,
            JsonValueKind.Undefined => true,
            JsonValueKind.String => string.IsNullOrWhiteSpace(value.GetString()),
            _ => false,
        };
    }

    private static Party MapParty(ClaudeParty src, string fallbackName)
    {
        var party = new Party
        {
            Name = src.Name ?? fallbackName,
            TaxId = src.TaxId,
            RegistrationId = src.RegistrationId,
            Address = src.Address,
            City = src.City,
            PostalCode = src.PostalCode,
            Country = src.Country,
            Phone = src.Phone,
            Email = src.Email,
            BankAccounts = src.BankAccounts
                .Select(b => new BankAccount { AccountNumber = b.AccountNumber, BankName = b.BankName })
                .ToList(),
        };

        party.BankAccount = party.BankAccounts.FirstOrDefault()?.AccountNumber;
        return party;
    }

    private static void SyncLegacyTotals(Invoice invoice)
    {
        if (invoice.Summary is null) return;

        if (invoice.Summary.NetAmount.HasValue)
            invoice.NetAmount = invoice.Summary.NetAmount.Value;
        if (invoice.Summary.VatAmount.HasValue)
            invoice.VatAmount = invoice.Summary.VatAmount.Value;
        if (invoice.Summary.TotalAmount.HasValue)
            invoice.TotalAmount = invoice.Summary.TotalAmount.Value;

        var firstRate = invoice.Items.FirstOrDefault(i => i.VatRate.HasValue)?.VatRate;
        if (firstRate.HasValue) invoice.VatRate = firstRate.Value;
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

    private static InvoiceDto ToDto(Invoice i)
    {
        var supplierParty = i.SupplierParty ?? new Party { Name = i.Supplier, TaxId = i.SupplierTaxId };

        if (supplierParty.BankAccounts.Count == 0 &&
            !string.IsNullOrWhiteSpace(supplierParty.BankAccount ?? i.SupplierBankAccount))
        {
            supplierParty.BankAccounts.Add(new BankAccount
            {
                AccountNumber = supplierParty.BankAccount ?? i.SupplierBankAccount,
            });
        }

        var customerParty = i.CustomerParty ?? new Party { Name = i.Customer };
        if (customerParty.BankAccounts.Count == 0 && !string.IsNullOrWhiteSpace(customerParty.BankAccount))
        {
            customerParty.BankAccounts.Add(new BankAccount
            {
                AccountNumber = customerParty.BankAccount,
            });
        }

        return new InvoiceDto
        {
            Id = i.Id,
            CompanyId = i.CompanyId,
            Type = i.Type,
            InvoiceNumber = i.InvoiceNumber,
            InvoiceDate = i.InvoiceDate,
            DueDate = i.DueDate,
            ServicePeriod = i.ServicePeriod,
            PlaceOfIssue = i.PlaceOfIssue,
            Supplier = i.Supplier,
            Customer = i.Customer,
            SupplierParty = supplierParty,
            CustomerParty = customerParty,
            Items = i.Items,
            Summary = i.Summary ?? new InvoiceSummary
            {
                NetAmount = i.NetAmount,
                VatAmount = i.VatAmount,
                TotalAmount = i.TotalAmount,
            },
            NetAmount = i.NetAmount,
            VatAmount = i.VatAmount,
            TotalAmount = i.TotalAmount,
            VatRate = i.VatRate,
            Status = i.Status,
            SupplierTaxId = i.SupplierTaxId,
            SupplierBankAccount = i.SupplierBankAccount,
            PaymentMethod = i.PaymentMethod,
            Currency = i.Currency,
            AdditionalFields = i.AdditionalFields ?? new(),
            JournalEntry = i.JournalEntry,
            FileUrl = i.FileUrl,
            Notes = i.Notes,
            CreatedAt = i.CreatedAt,
        };
    }

    private void Seed()
    {
        _invoices.Add(BuildSeed("i1", "c1", "incoming", "F-2026-00042", "2026-02-12", "2026-03-12",
            "Комерц Импекс ДОО", "Blameja Uvoz-Izvoz DOOEL",
            "Канцелариски материјали", 10, "парче", 2000m, 20000m, 18m, 3600m, 23600m, "unprocessed"));
        _invoices.Add(BuildSeed("i2", "c1", "outgoing", "F-2026-00101", "2026-02-18", "2026-03-18",
            "Blameja Uvoz-Izvoz DOOEL", "Пеликан ДООЕЛ",
            "Продажба на стоки", 5, "парче", 4000m, 20000m, 18m, 3600m, 23600m, "processed"));
        _invoices.Add(BuildSeed("i3", "c2", "incoming", "SK-2026-0007", "2026-03-02", "2026-04-01",
            "Македонски Телеком АД", "Скопје Трејд ДОО",
            "Интернет услуги", 1, "месец", 3500m, 3500m, 18m, 630m, 4130m, "paid"));
        _invoices.Add(BuildSeed("i4", "c3", "outgoing", "OH-2026-0025", "2026-03-15", "2026-04-15",
            "Охрид Услуги ДООЕЛ", "Хотел Белви",
            "Консалтинг услуги", 20, "час", 1500m, 30000m, 18m, 5400m, 35400m, "unprocessed"));
        _invoices.Add(BuildSeed("i5", "c2", "outgoing", "SK-2026-0102", "2026-04-01", "2026-05-01",
            "Скопје Трејд ДОО", "Винарија Тиквеш",
            "Амбалажа", 200, "парче", 50m, 10000m, 18m, 1800m, 11800m, "unprocessed"));
    }

    private static Invoice BuildSeed(
        string id,
        string companyId,
        string type,
        string number,
        string date,
        string due,
        string supplier,
        string customer,
        string desc,
        decimal qty,
        string unit,
        decimal price,
        decimal net,
        decimal vatRate,
        decimal vat,
        decimal total,
        string status)
    {
        return new Invoice
        {
            Id = id,
            CompanyId = companyId,
            Type = type,
            InvoiceNumber = number,
            InvoiceDate = date,
            DueDate = due,
            Supplier = supplier,
            Customer = customer,
            SupplierParty = new Party { Name = supplier },
            CustomerParty = new Party { Name = customer },
            Items = new List<InvoiceItem>
            {
                new()
                {
                    Description = desc,
                    Quantity = qty,
                    Unit = unit,
                    PriceExVat = price,
                    NetAmount = net,
                    VatRate = vatRate,
                    VatAmount = vat,
                    TotalAmount = total,
                },
            },
            Summary = new InvoiceSummary
            {
                NetAmount = net,
                VatAmount = vat,
                TotalAmount = total,
            },
            NetAmount = net,
            VatAmount = vat,
            TotalAmount = total,
            VatRate = vatRate,
            Status = status,
        };
    }
}