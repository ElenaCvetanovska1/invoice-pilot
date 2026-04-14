using InvoicePilot.Api.DTOs;
using InvoicePilot.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace InvoicePilot.Api.Controllers;

[ApiController]
[Route("api/companies")]
public class CompaniesController : ControllerBase
{
    private readonly ICompanyService _service;

    public CompaniesController(ICompanyService service)
    {
        _service = service;
    }

    [HttpGet]
    public ActionResult<IEnumerable<CompanyDto>> GetAll() => Ok(_service.GetAll());

    [HttpGet("{id}")]
    public ActionResult<CompanyDto> GetById(string id)
    {
        var company = _service.GetById(id);
        return company is null ? NotFound() : Ok(company);
    }

    [HttpPost]
    public ActionResult<CompanyDto> Create([FromBody] CreateCompanyRequest request)
    {
        var created = _service.Create(request);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id}")]
    public ActionResult<CompanyDto> Update(string id, [FromBody] CreateCompanyRequest request)
    {
        var updated = _service.Update(id, request);
        return updated is null ? NotFound() : Ok(updated);
    }

    [HttpDelete("{id}")]
    public IActionResult Delete(string id)
    {
        return _service.Delete(id) ? NoContent() : NotFound();
    }
}
