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

    public ActivityLogController(IActivityLogService activityLogService)
    {
        _activityLogService = activityLogService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<IEnumerable<ActivityLogResponse>>>> GetLogs(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken cancellationToken)
    {
        var result = await _activityLogService.GetActivityLogsAsync(from, to, cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<int>>> CreateLog(
        [FromBody] CreateActivityLogRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _activityLogService.CreateActivityLogAsync(request, cancellationToken);
        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}
