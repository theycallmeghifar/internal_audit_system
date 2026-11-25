using Aldis.Contracts.ActivityLogs;
using Aldis.Contracts.Common;

namespace Aldis.Application.Interfaces.Services;

public interface IActivityLogService
{
    Task<ApiResponse<IEnumerable<ActivityLogResponse>>> GetActivityLogsAsync(
        DateTime? from = null,
        DateTime? to = null,
        CancellationToken cancellationToken = default);

    Task<ApiResponse<int>> CreateActivityLogAsync(CreateActivityLogRequest request, CancellationToken cancellationToken = default);
}
