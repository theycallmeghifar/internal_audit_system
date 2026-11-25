using System.Data;
using System.Data.Common;
using Aldis.Application.Interfaces.Repositories;
using Aldis.Contracts.Standards;
using Aldis.Persistence.Context;
using Microsoft.EntityFrameworkCore;

namespace Aldis.Persistence.Repositories;

public class IsoStandardRepository : IIsoStandardRepository
{
    private readonly AldisDbContext _context;

    public IsoStandardRepository(AldisDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<IsoStandardResponse>> GetAllIsoStandardsAsync(CancellationToken cancellationToken = default)
    {
        var result = new List<IsoStandardResponse>();
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT * FROM sp_get_iso_standards();";
        command.CommandType = CommandType.Text;

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        while (await reader.ReadAsync(cancellationToken))
        {
            result.Add(new IsoStandardResponse
            {
                Id = reader.GetInt32(reader.GetOrdinal("id")),
                Code = reader.GetString(reader.GetOrdinal("code")),
                Version = reader.IsDBNull(reader.GetOrdinal("version")) ? null : reader.GetString(reader.GetOrdinal("version")),
                Title = reader.GetString(reader.GetOrdinal("title")),
                CategoryId = reader.IsDBNull(reader.GetOrdinal("category_id")) ? null : reader.GetInt32(reader.GetOrdinal("category_id")),
                CategoryName = reader.IsDBNull(reader.GetOrdinal("category_name")) ? null : reader.GetString(reader.GetOrdinal("category_name")),
                EffectiveDate = reader.IsDBNull(reader.GetOrdinal("effective_date")) ? null : DateOnly.FromDateTime(reader.GetDateTime(reader.GetOrdinal("effective_date"))),
                CreatedBy = reader.GetString(reader.GetOrdinal("created_by")),
                CreatedDate = reader.GetDateTime(reader.GetOrdinal("created_date")),
                UpdateBy = reader.IsDBNull(reader.GetOrdinal("update_by")) ? null : reader.GetString(reader.GetOrdinal("update_by")),
                UpdateDate = reader.IsDBNull(reader.GetOrdinal("update_date")) ? null : reader.GetDateTime(reader.GetOrdinal("update_date")),
                IsActive = reader.GetBoolean(reader.GetOrdinal("is_active"))
            });
        }

        return result;
    }

    public async Task<IsoStandardResponse?> GetStandardByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT * FROM sp_get_iso_standard_by_id(@p_id);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_id", id);

        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (await reader.ReadAsync(cancellationToken))
        {
            return new IsoStandardResponse
            {
                Id = reader.GetInt32(reader.GetOrdinal("id")),
                Code = reader.GetString(reader.GetOrdinal("code")),
                Version = reader.IsDBNull(reader.GetOrdinal("version")) ? null : reader.GetString(reader.GetOrdinal("version")),
                Title = reader.GetString(reader.GetOrdinal("title")),
                CategoryId = reader.IsDBNull(reader.GetOrdinal("category_id")) ? null : reader.GetInt32(reader.GetOrdinal("category_id")),
                CategoryName = reader.IsDBNull(reader.GetOrdinal("category_name")) ? null : reader.GetString(reader.GetOrdinal("category_name")),
                EffectiveDate = reader.IsDBNull(reader.GetOrdinal("effective_date")) ? null : DateOnly.FromDateTime(reader.GetDateTime(reader.GetOrdinal("effective_date"))),
                CreatedBy = reader.GetString(reader.GetOrdinal("created_by")),
                CreatedDate = reader.GetDateTime(reader.GetOrdinal("created_date")),
                UpdateBy = reader.IsDBNull(reader.GetOrdinal("update_by")) ? null : reader.GetString(reader.GetOrdinal("update_by")),
                UpdateDate = reader.IsDBNull(reader.GetOrdinal("update_date")) ? null : reader.GetDateTime(reader.GetOrdinal("update_date")),
                IsActive = reader.GetBoolean(reader.GetOrdinal("is_active"))
            };
        }

        return null;
    }

    public async Task<int> CreateIsoStandardAsync(CreateIsoStandardRequest request, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_create_iso_standard(@p_code, @p_version, @p_title, @p_category_id, @p_effective_date::date, @p_created_by);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_code", request.Code);
        AddParameter(command, "@p_version", (object?)request.Version ?? DBNull.Value);
        AddParameter(command, "@p_title", request.Title);
        AddParameter(command, "@p_category_id", request.CategoryId > 0 ? request.CategoryId.Value : DBNull.Value);
        AddParameter(command, "@p_effective_date", request.EffectiveDate.HasValue ? request.EffectiveDate.Value : DBNull.Value, DbType.Date);
        AddParameter(command, "@p_created_by", string.IsNullOrWhiteSpace(request.CreatedBy) ? "system" : request.CreatedBy);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return Convert.ToInt32(result);
    }

    public async Task<bool> UpdateStandardAsync(int id, UpdateIsoStandardRequest request, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_update_iso_standard(@p_id, @p_code, @p_version, @p_title, @p_category_id, @p_effective_date::date, @p_update_by);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_id", id);
        AddParameter(command, "@p_code", request.Code);
        AddParameter(command, "@p_version", (object?)request.Version ?? DBNull.Value);
        AddParameter(command, "@p_title", request.Title);
        AddParameter(command, "@p_category_id", request.CategoryId > 0 ? request.CategoryId.Value : DBNull.Value);
        AddParameter(command, "@p_effective_date", request.EffectiveDate.HasValue ? request.EffectiveDate.Value : DBNull.Value, DbType.Date);
        AddParameter(command, "@p_update_by", string.IsNullOrWhiteSpace(request.UpdateBy) ? "system" : request.UpdateBy);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return result is bool b && b;
    }

    public async Task<bool> DeleteStandardAsync(int id, string updateBy, CancellationToken cancellationToken = default)
    {
        var connection = _context.Database.GetDbConnection();

        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync(cancellationToken);

        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT sp_delete_iso_standard(@p_id, @p_update_by);";
        command.CommandType = CommandType.Text;

        AddParameter(command, "@p_id", id);
        AddParameter(command, "@p_update_by", string.IsNullOrWhiteSpace(updateBy) ? "system" : updateBy);

        var result = await command.ExecuteScalarAsync(cancellationToken);
        return result is bool b && b;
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
