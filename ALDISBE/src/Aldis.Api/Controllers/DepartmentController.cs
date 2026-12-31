using Aldis.Api.Security;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.Common;
using Aldis.Contracts.Departments;
using Microsoft.AspNetCore.Mvc;

namespace Aldis.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DepartmentController : ControllerBase
{
    private readonly IDepartmentService _departmentService;
    private readonly ICurrentUserService _currentUserService;
    private readonly IUserRepository _userRepository;

    public DepartmentController(
        IDepartmentService departmentService,
        ICurrentUserService currentUserService,
        IUserRepository userRepository)
    {
        _departmentService = departmentService;
        _currentUserService = currentUserService;
        _userRepository = userRepository;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IEnumerable<DepartmentResponse>>>> GetAll(CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _departmentService.GetAllDepartmentsAsync(cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<DepartmentResponse>>> GetById(int id, CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _departmentService.GetDepartmentByIdAsync(id, cancellationToken);
        if (!result.Success)
            return NotFound(result);

        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<int>>> Create([FromBody] CreateDepartmentRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _departmentService.CreateDepartmentAsync(request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Update(int id, [FromBody] UpdateDepartmentRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _departmentService.UpdateDepartmentAsync(id, request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Delete(int id, [FromQuery] string? updateBy, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _departmentService.DeleteDepartmentAsync(id, updateBy ?? "system", cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
