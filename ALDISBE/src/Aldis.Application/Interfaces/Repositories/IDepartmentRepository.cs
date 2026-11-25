using Aldis.Contracts.Departments;

namespace Aldis.Application.Interfaces.Repositories;

public interface IDepartmentRepository
{
    Task<IEnumerable<DepartmentResponse>> GetAllDepartmentsAsync(CancellationToken cancellationToken = default);
    Task<DepartmentResponse?> GetDepartmentByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<int> CreateDepartmentAsync(CreateDepartmentRequest request, CancellationToken cancellationToken = default);
    Task<bool> UpdateDepartmentAsync(int id, UpdateDepartmentRequest request, CancellationToken cancellationToken = default);
    Task<bool> DeleteDepartmentAsync(int id, string updateBy, CancellationToken cancellationToken = default);
}
