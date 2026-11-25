using Aldis.Contracts.Standards;

namespace Aldis.Application.Interfaces.Repositories;

public interface IIsoStandardRepository
{
    Task<IEnumerable<IsoStandardResponse>> GetAllIsoStandardsAsync(CancellationToken cancellationToken = default);
    Task<IsoStandardResponse?> GetStandardByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<int> CreateIsoStandardAsync(CreateIsoStandardRequest request, CancellationToken cancellationToken = default);
    Task<bool> UpdateStandardAsync(int id, UpdateIsoStandardRequest request, CancellationToken cancellationToken = default);
    Task<bool> DeleteStandardAsync(int id, string updateBy, CancellationToken cancellationToken = default);
}
