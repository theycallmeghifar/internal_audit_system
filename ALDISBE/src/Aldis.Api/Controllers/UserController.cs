using Aldis.Api.Security;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.Common;
using Aldis.Contracts.Users;
using Microsoft.AspNetCore.Mvc;

namespace Aldis.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UserController : ControllerBase
{
    private readonly IUserService _userService;
    private readonly ICurrentUserService _currentUserService;
    private readonly IUserRepository _userRepository;

    public UserController(
        IUserService userService,
        ICurrentUserService currentUserService,
        IUserRepository userRepository)
    {
        _userService = userService;
        _currentUserService = currentUserService;
        _userRepository = userRepository;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IEnumerable<UserResponse>>>> GetAll(CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _userService.GetAllUsersAsync(cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<UserResponse>>> GetById(int id, CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _userService.GetUserByIdAsync(id, cancellationToken);
        if (!result.Success)
            return NotFound(result);

        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<int>>> Create([FromBody] CreateUserRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _userService.CreateUserAsync(request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Update(int id, [FromBody] UpdateUserRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _userService.UpdateUserAsync(id, request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Delete(int id, [FromQuery] string? updateBy, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _userService.DeleteUserAsync(id, updateBy ?? "system", cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
