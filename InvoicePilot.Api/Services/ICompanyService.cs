using InvoicePilot.Api.DTOs;

namespace InvoicePilot.Api.Services;

public interface ICompanyService
{
    IEnumerable<CompanyDto> GetAll();
    CompanyDto? GetById(string id);
    CompanyDto Create(CreateCompanyRequest request);
    CompanyDto? Update(string id, CreateCompanyRequest request);
    bool Delete(string id);
}
