using Aldis.Contracts.ActivityLogs;

namespace Aldis.Application.Interfaces.Repositories;

public interface IActivityLogRepository
{
    Task<IEnumerable<ActivityLogResponse>> GetActivityLogsAsync(DateTime? from = null, DateTime? to = null, CancellationToken cancellationToken = default);
    Task<int> CreateActivityLogAsync(CreateActivityLogRequest request, CancellationToken cancellationToken = default);
}
