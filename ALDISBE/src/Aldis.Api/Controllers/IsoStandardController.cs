using Aldis.Api.Security;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.Common;
using Aldis.Contracts.Standards;
using Microsoft.AspNetCore.Mvc;

namespace Aldis.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class IsoStandardController : ControllerBase
{
    private readonly IIsoStandardService _isoStandardService;
    private readonly ICurrentUserService _currentUserService;
    private readonly IUserRepository _userRepository;

    public IsoStandardController(
        IIsoStandardService isoStandardService,
        ICurrentUserService currentUserService,
        IUserRepository userRepository)
    {
        _isoStandardService = isoStandardService;
        _currentUserService = currentUserService;
        _userRepository = userRepository;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IEnumerable<IsoStandardResponse>>>> GetAll(CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoStandardService.GetAllIsoStandardsAsync(cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<IsoStandardResponse>>> GetById(int id, CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoStandardService.GetStandardByIdAsync(id, cancellationToken);
        if (!result.Success)
            return NotFound(result);

        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<int>>> Create([FromBody] CreateIsoStandardRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoStandardService.CreateIsoStandardAsync(request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Update(int id, [FromBody] UpdateIsoStandardRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoStandardService.UpdateStandardAsync(id, request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Delete(int id, [FromQuery] string? updateBy, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoStandardService.DeleteStandardAsync(id, updateBy ?? "system", cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
