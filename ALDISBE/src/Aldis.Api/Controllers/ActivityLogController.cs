using Aldis.Api.Security;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.ActivityLogs;
using Aldis.Contracts.Common;
using Microsoft.AspNetCore.Mvc;

namespace Aldis.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ActivityLogController : ControllerBase
{
    private readonly IActivityLogService _activityLogService;
    private readonly ICurrentUserService _currentUserService;
    private readonly IUserRepository _userRepository;

    public ActivityLogController(
        IActivityLogService activityLogService,
        ICurrentUserService currentUserService,
        IUserRepository userRepository)
    {
        _activityLogService = activityLogService;
        _currentUserService = currentUserService;
        _userRepository = userRepository;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IEnumerable<ActivityLogResponse>>>> GetLogs(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _activityLogService.GetActivityLogsAsync(from, to, cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<int>>> CreateLog(
        [FromBody] CreateActivityLogRequest request,
        CancellationToken cancellationToken)
    {
        if (await this.EnsureAuthenticatedAsync(_currentUserService, _userRepository, cancellationToken) is { } authError)
            return authError;

        var result = await _activityLogService.CreateActivityLogAsync(request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
