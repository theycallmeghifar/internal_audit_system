using System.Data;
using System.Data.Common;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Contracts.Auth;
using Aldis.Contracts.Users;
using Aldis.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace Aldis.Persistence.Repositories;

public class UserRepository : IUserRepository
{
    private readonly AldisDbContext _context;

    public UserRepository(AldisDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<UserResponse>> GetAllUsersAsync(CancellationToken cancellationToken = default)
    {
        var result = new List<UserResponse>();
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT * FROM sp_get_users();";
        command.CommandType = CommandType.Text;

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            result.Add(new UserResponse
            {
                Id = reader.GetInt32(reader.GetOrdinal("id")),
                EmployeeId = reader.GetString(reader.GetOrdinal("employee_id")),
                Fullname = reader.GetString(reader.GetOrdinal("fullname")),
                Nickname = reader.IsDBNull(reader.GetOrdinal("nickname")) ? null : reader.GetString(reader.GetOrdinal("nickname")),
                Email = reader.GetString(reader.GetOrdinal("email")),
                DepartmentId = reader.IsDBNull(reader.GetOrdinal("department_id")) ? null : reader.GetInt32(reader.GetOrdinal("department_id")),
                DepartmentName = reader.IsDBNull(reader.GetOrdinal("department_name")) ? null : reader.GetString(reader.GetOrdinal("department_name")),
                JobLevel = reader.IsDBNull(reader.GetOrdinal("job_level")) ? null : reader.GetString(reader.GetOrdinal("job_level")),
                JobTitle = reader.IsDBNull(reader.GetOrdinal("job_title")) ? null : reader.GetString(reader.GetOrdinal("job_title")),
                Role = reader.IsDBNull(reader.GetOrdinal("role")) ? null : reader.GetString(reader.GetOrdinal("role")),
                CreatedBy = reader.GetString(reader.GetOrdinal("created_by")),
                CreatedDate = reader.GetDateTime(reader.GetOrdinal("created_date")),
                UpdateBy = reader.IsDBNull(reader.GetOrdinal("update_by")) ? null : reader.GetString(reader.GetOrdinal("update_by")),
                UpdateDate = reader.IsDBNull(reader.GetOrdinal("update_date")) ? null : reader.GetDateTime(reader.GetOrdinal("update_date")),
                IsActive = reader.GetBoolean(reader.GetOrdinal("is_active"))
            });
        }

        return result;
    }

    public async Task<UserResponse?> GetUserByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT * FROM sp_get_user_by_id(@p_id);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_id", id);

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            return null;

        return new UserResponse
        {
            Id = reader.GetInt32(reader.GetOrdinal("id")),
            EmployeeId = reader.GetString(reader.GetOrdinal("employee_id")),
            Fullname = reader.GetString(reader.GetOrdinal("fullname")),
            Nickname = reader.IsDBNull(reader.GetOrdinal("nickname")) ? null : reader.GetString(reader.GetOrdinal("nickname")),
            Email = reader.GetString(reader.GetOrdinal("email")),
            DepartmentId = reader.IsDBNull(reader.GetOrdinal("department_id")) ? null : reader.GetInt32(reader.GetOrdinal("department_id")),
            DepartmentName = reader.IsDBNull(reader.GetOrdinal("department_name")) ? null : reader.GetString(reader.GetOrdinal("department_name")),
            JobLevel = reader.IsDBNull(reader.GetOrdinal("job_level")) ? null : reader.GetString(reader.GetOrdinal("job_level")),
            JobTitle = reader.IsDBNull(reader.GetOrdinal("job_title")) ? null : reader.GetString(reader.GetOrdinal("job_title")),
            Role = reader.IsDBNull(reader.GetOrdinal("role")) ? null : reader.GetString(reader.GetOrdinal("role")),
            CreatedBy = reader.GetString(reader.GetOrdinal("created_by")),
            CreatedDate = reader.GetDateTime(reader.GetOrdinal("created_date")),
            UpdateBy = reader.IsDBNull(reader.GetOrdinal("update_by")) ? null : reader.GetString(reader.GetOrdinal("update_by")),
            UpdateDate = reader.IsDBNull(reader.GetOrdinal("update_date")) ? null : reader.GetDateTime(reader.GetOrdinal("update_date")),
            IsActive = reader.GetBoolean(reader.GetOrdinal("is_active"))
        };
    }

    public async Task<bool> UpdateUserAsync(int id, UpdateUserRequest request, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_update_user(@p_id, @p_employee_id, @p_fullname, @p_nickname, @p_email, @p_department_id::int, @p_job_level, @p_job_title, @p_role, @p_update_by);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_id", id, DbType.Int32);
        AddParameter(command, "@p_employee_id", request.EmployeeId, DbType.String);
        AddParameter(command, "@p_fullname", request.Fullname, DbType.String);
        AddParameter(command, "@p_nickname", (object?)request.Nickname ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_email", request.Email, DbType.String);
        AddParameter(command, "@p_department_id", request.DepartmentId > 0 ? request.DepartmentId.Value : DBNull.Value, DbType.Int32);
        AddParameter(command, "@p_job_level", (object?)request.JobLevel ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_job_title", (object?)request.JobTitle ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_role", (object?)request.Role ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_update_by", string.IsNullOrWhiteSpace(request.UpdateBy) ? "system" : request.UpdateBy, DbType.String);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToBoolean(result);
    }

    public async Task<bool> DeleteUserAsync(int id, string updateBy, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_delete_user(@p_id, @p_update_by);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_id", id);
        AddParameter(command, "@p_update_by", string.IsNullOrWhiteSpace(updateBy) ? "system" : updateBy);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToBoolean(result);
    }

    public async Task<int> CreateUserAsync(CreateUserRequest request, string? passwordHash = null, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_create_user(@p_employee_id, @p_fullname, @p_nickname, @p_email, @p_department_id::int, @p_job_level, @p_job_title, @p_role, @p_created_by, @p_password_hash);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_employee_id", request.EmployeeId, DbType.String);
        AddParameter(command, "@p_fullname", request.Fullname, DbType.String);
        AddParameter(command, "@p_nickname", (object?)request.Nickname ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_email", request.Email, DbType.String);
        AddParameter(command, "@p_department_id", request.DepartmentId > 0 ? request.DepartmentId.Value : DBNull.Value, DbType.Int32);
        AddParameter(command, "@p_job_level", (object?)request.JobLevel ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_job_title", (object?)request.JobTitle ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_role", (object?)request.Role ?? DBNull.Value, DbType.String);
        AddParameter(command, "@p_created_by", string.IsNullOrWhiteSpace(request.CreatedBy) ? "system" : request.CreatedBy, DbType.String);
        AddParameter(command, "@p_password_hash", (object?)passwordHash ?? DBNull.Value, DbType.String);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToInt32(result);
    }

    public async Task<UserAuthRecord?> GetUserByEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT * FROM sp_get_user_by_email(@p_email);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_email", email);

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            return null;

        var user = new UserResponse
        {
            Id = reader.GetInt32(reader.GetOrdinal("id")),
            EmployeeId = reader.GetString(reader.GetOrdinal("employee_id")),
            Fullname = reader.GetString(reader.GetOrdinal("fullname")),
            Nickname = reader.IsDBNull(reader.GetOrdinal("nickname")) ? null : reader.GetString(reader.GetOrdinal("nickname")),
            Email = reader.GetString(reader.GetOrdinal("email")),
            DepartmentId = reader.IsDBNull(reader.GetOrdinal("department_id")) ? null : reader.GetInt32(reader.GetOrdinal("department_id")),
            DepartmentName = reader.IsDBNull(reader.GetOrdinal("department_name")) ? null : reader.GetString(reader.GetOrdinal("department_name")),
            JobLevel = reader.IsDBNull(reader.GetOrdinal("job_level")) ? null : reader.GetString(reader.GetOrdinal("job_level")),
            JobTitle = reader.IsDBNull(reader.GetOrdinal("job_title")) ? null : reader.GetString(reader.GetOrdinal("job_title")),
            Role = reader.IsDBNull(reader.GetOrdinal("role")) ? null : reader.GetString(reader.GetOrdinal("role")),
            IsActive = reader.GetBoolean(reader.GetOrdinal("is_active"))
        };

        var passwordHash = reader.IsDBNull(reader.GetOrdinal("password_hash")) ? null : reader.GetString(reader.GetOrdinal("password_hash"));

        return new UserAuthRecord
        {
            User = user,
            PasswordHash = passwordHash
        };
    }

    public async Task<bool> UpdatePasswordAsync(int userId, string passwordHash, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_update_user_password(@p_user_id, @p_password_hash);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_user_id", userId);
        AddParameter(command, "@p_password_hash", passwordHash);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToBoolean(result);
    }

    public async Task<bool> SetPasswordResetOtpAsync(string email, string otp, DateTime expiry, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_set_password_reset_otp(@p_email, @p_otp, @p_expiry::timestamp);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_email", email.Trim(), DbType.String);
        AddParameter(command, "@p_otp", otp.Trim(), DbType.String);
        AddParameter(command, "@p_expiry", expiry, DbType.DateTime);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToBoolean(result);
    }

    public async Task<bool> VerifyPasswordResetOtpAsync(string email, string otp, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_verify_password_reset_otp(@p_email, @p_otp);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_email", email.Trim(), DbType.String);
        AddParameter(command, "@p_otp", otp.Trim(), DbType.String);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToBoolean(result);
    }

    public async Task<bool> ResetPasswordAsync(string email, string otp, string newPasswordHash, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_reset_password(@p_email, @p_otp, @p_new_password_hash);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_email", email.Trim(), DbType.String);
        AddParameter(command, "@p_otp", otp.Trim(), DbType.String);
        AddParameter(command, "@p_new_password_hash", newPasswordHash, DbType.String);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToBoolean(result);
    }

    private static void AddParameter(DbCommand command, string name, object value, DbType? dbType = null)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value;
        if (dbType.HasValue)
        {
            parameter.DbType = dbType.Value;
        }
        command.Parameters.Add(parameter);
    }
}
