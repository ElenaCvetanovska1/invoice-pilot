using InvoicePilot.Api.DTOs;
using InvoicePilot.Api.Models;

namespace InvoicePilot.Api.Services;

public class CompanyService : ICompanyService
{
    private readonly List<Company> _companies;
    private readonly JsonStore<Company> _store;
    private readonly object _lock = new();

    public CompanyService(IWebHostEnvironment env)
    {
        var dataDir = DataPaths.GetDataDir(env);
        _store = new JsonStore<Company>(Path.Combine(dataDir, "companies.json"));
        if (_store.Exists())
        {
            _companies = _store.Load();
        }
        else
        {
            _companies = new List<Company>();
            Seed();
            _store.Save(_companies);
        }
    }

    internal List<Company> GetRaw() => _companies;

    public IEnumerable<CompanyDto> GetAll() => _companies.Select(ToDto);

    public CompanyDto? GetById(string id)
    {
        var company = _companies.FirstOrDefault(c => c.Id == id);
        return company is null ? null : ToDto(company);
    }

    public CompanyDto Create(CreateCompanyRequest request)
    {
        var company = new Company
        {
            Name = request.Name,
            TaxId = request.TaxId,
            Address = request.Address,
            City = request.City,
            Phone = request.Phone,
            Email = request.Email,
            BankAccount = request.BankAccount,
            BusinessType = request.BusinessType,
            AiContext = request.AiContext,
        };
        lock (_lock)
        {
            _companies.Add(company);
            _store.Save(_companies);
        }
        return ToDto(company);
    }

    public CompanyDto? Update(string id, CreateCompanyRequest request)
    {
        lock (_lock)
        {
            var company = _companies.FirstOrDefault(c => c.Id == id);
            if (company is null) return null;
            company.Name = request.Name;
            company.TaxId = request.TaxId;
            company.Address = request.Address;
            company.City = request.City;
            company.Phone = request.Phone;
            company.Email = request.Email;
            company.BankAccount = request.BankAccount;
            company.BusinessType = request.BusinessType;
            company.AiContext = request.AiContext;
            _store.Save(_companies);
            return ToDto(company);
        }
    }

    public bool Delete(string id)
    {
        lock (_lock)
        {
            var company = _companies.FirstOrDefault(c => c.Id == id);
            if (company is null) return false;
            _companies.Remove(company);
            _store.Save(_companies);
            return true;
        }
    }

    private static CompanyDto ToDto(Company c) => new()
    {
        Id = c.Id,
        Name = c.Name,
        TaxId = c.TaxId,
        Address = c.Address,
        City = c.City,
        Phone = c.Phone,
        Email = c.Email,
        BankAccount = c.BankAccount,
        BusinessType = c.BusinessType,
        AiContext = c.AiContext,
        CreatedAt = c.CreatedAt,
    };

    private void Seed()
    {
        _companies.Add(new Company
        {
            Id = "c1",
            Name = "Blameja Uvoz-Izvoz DOOEL",
            TaxId = "MK4002010517327",
            Address = "ул. Партизанска бр. 42",
            City = "Битола",
            Phone = "+389 47 123 456",
            Email = "info@blameja.mk",
            BankAccount = "300000000123456",
            BusinessType = "trade",
        });
        _companies.Add(new Company
        {
            Id = "c2",
            Name = "Скопје Трејд ДОО",
            TaxId = "MK4030010512345",
            Address = "бул. Илинден бр. 100",
            City = "Скопје",
            Phone = "+389 2 321 654",
            Email = "contact@skopjetrade.mk",
            BankAccount = "210000000987654",
            BusinessType = "trade",
        });
        _companies.Add(new Company
        {
            Id = "c3",
            Name = "Охрид Услуги ДООЕЛ",
            TaxId = "MK4020010598765",
            Address = "ул. Македонски Просветители бр. 7",
            City = "Охрид",
            Phone = "+389 46 555 888",
            Email = "office@ohridusluzi.mk",
            BankAccount = "270000000246810",
            BusinessType = "services",
        });
    }
}
