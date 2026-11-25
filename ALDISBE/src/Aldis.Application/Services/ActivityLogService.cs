using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.ActivityLogs;
using Aldis.Contracts.Common;

namespace Aldis.Application.Services;

public class ActivityLogService : IActivityLogService
{
    private readonly IActivityLogRepository _activityLogRepository;

    public ActivityLogService(IActivityLogRepository activityLogRepository)
    {
        _activityLogRepository = activityLogRepository;
    }

    public async Task<ApiResponse<IEnumerable<ActivityLogResponse>>> GetActivityLogsAsync(
        DateTime? from = null,
        DateTime? to = null,
        CancellationToken cancellationToken = default)
    {
        var logs = await _activityLogRepository.GetActivityLogsAsync(from, to, cancellationToken);
        return ApiResponse<IEnumerable<ActivityLogResponse>>.Ok(logs);
    }

    public async Task<ApiResponse<int>> CreateActivityLogAsync(CreateActivityLogRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Activity))
            return ApiResponse<int>.Fail("Activity description is required.");

        var logId = await _activityLogRepository.CreateActivityLogAsync(request, cancellationToken);
        return ApiResponse<int>.Ok(logId, "Activity logged successfully.");
    }
}
