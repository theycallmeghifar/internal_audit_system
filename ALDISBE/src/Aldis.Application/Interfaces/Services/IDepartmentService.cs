using Aldis.Contracts.Common;
using Aldis.Contracts.Departments;

namespace Aldis.Application.Interfaces.Services;

public interface IDepartmentService
{
    Task<ApiResponse<IEnumerable<DepartmentResponse>>> GetAllDepartmentsAsync(CancellationToken cancellationToken = default);
    Task<ApiResponse<DepartmentResponse?>> GetDepartmentByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<ApiResponse<int>> CreateDepartmentAsync(CreateDepartmentRequest request, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> UpdateDepartmentAsync(int id, UpdateDepartmentRequest request, CancellationToken cancellationToken = default);
    Task<ApiResponse<bool>> DeleteDepartmentAsync(int id, string updateBy, CancellationToken cancellationToken = default);
}
