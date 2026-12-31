using Aldis.Api.Security;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.Categories;
using Aldis.Contracts.Common;
using Microsoft.AspNetCore.Mvc;

namespace Aldis.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class IsoCategoryController : ControllerBase
{
    private readonly IIsoCategoryService _isoCategoryService;
    private readonly ICurrentUserService _currentUserService;
    private readonly IUserRepository _userRepository;

    public IsoCategoryController(
        IIsoCategoryService isoCategoryService,
        ICurrentUserService currentUserService,
        IUserRepository userRepository)
    {
        _isoCategoryService = isoCategoryService;
        _currentUserService = currentUserService;
        _userRepository = userRepository;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IEnumerable<IsoCategoryResponse>>>> GetAll(CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoCategoryService.GetAllIsoCategoriesAsync(cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<IsoCategoryResponse>>> GetById(int id, CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoCategoryService.GetCategoryByIdAsync(id, cancellationToken);
        if (!result.Success)
            return NotFound(result);

        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<int>>> Create([FromBody] CreateIsoCategoryRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoCategoryService.CreateIsoCategoryAsync(request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Update(int id, [FromBody] UpdateIsoCategoryRequest request, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoCategoryService.UpdateCategoryAsync(id, request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    [HttpDelete("{id:int}")]
    public async Task<ActionResult<ApiResponse<bool>>> Delete(int id, [FromQuery] string? updateBy, CancellationToken cancellationToken)
    {
        if (await this.EnsureAdministratorAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _isoCategoryService.DeleteCategoryAsync(id, updateBy ?? "system", cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
