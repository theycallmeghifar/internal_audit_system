using System.Data;
using System.Data.Common;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Contracts.ActivityLogs;
using Aldis.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace Aldis.Persistence.Repositories;

public class ActivityLogRepository : IActivityLogRepository
{
    private readonly AldisDbContext _context;

    public ActivityLogRepository(AldisDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<ActivityLogResponse>> GetActivityLogsAsync(DateTime? from = null, DateTime? to = null, CancellationToken cancellationToken = default)
    {
        var result = new List<ActivityLogResponse>();
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT * FROM sp_get_activity_logs(@p_from, @p_to);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_from", (object?)from ?? DBNull.Value);
        AddParameter(command, "@p_to", (object?)to ?? DBNull.Value);

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            result.Add(new ActivityLogResponse
            {
                Id = reader.GetInt32(reader.GetOrdinal("id")),
                UserId = reader.IsDBNull(reader.GetOrdinal("user_id")) ? null : reader.GetInt32(reader.GetOrdinal("user_id")),
                UserEmail = reader.GetString(reader.GetOrdinal("user_email")),
                UserName = reader.GetString(reader.GetOrdinal("user_name")),
                Activity = reader.GetString(reader.GetOrdinal("activity")),
                LogDatetime = reader.GetDateTime(reader.GetOrdinal("log_datetime")),
                IsActive = reader.GetBoolean(reader.GetOrdinal("is_active"))
            });
        }

        return result;
    }

    public async Task<int> CreateActivityLogAsync(CreateActivityLogRequest request, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_create_activity_log(@p_user_id, @p_activity, @p_created_by);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_user_id", request.UserId > 0 ? request.UserId.Value : DBNull.Value);
        AddParameter(command, "@p_activity", request.Activity);
        AddParameter(command, "@p_created_by", string.IsNullOrWhiteSpace(request.CreatedBy) ? "system" : request.CreatedBy);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToInt32(result);
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
