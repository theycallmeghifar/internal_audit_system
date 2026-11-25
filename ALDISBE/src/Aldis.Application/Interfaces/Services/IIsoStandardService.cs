using Aldis.Contracts.Common;
using Aldis.Contracts.Standards;

namespace Aldis.Application.Interfaces.Services;

public interface IIsoStandardService
{
    Task<ApiResponse<IEnumerable<IsoStandardResponse>>> GetAllIsoStandardsAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<IsoStandardResponse?>> GetStandardByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<ApiResponse<int>> CreateIsoStandardAsync(CreateIsoStandardRequest request, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> UpdateStandardAsync(int id, UpdateIsoStandardRequest request, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> DeleteStandardAsync(int id, string updateBy, CancellationToken cancellationToken = default);
}
