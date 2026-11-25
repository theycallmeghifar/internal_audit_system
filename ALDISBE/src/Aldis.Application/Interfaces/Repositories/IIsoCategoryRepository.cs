using Aldis.Contracts.Categories;

namespace Aldis.Application.Interfaces.Repositories;

public interface IIsoCategoryRepository
{
    Task<IEnumerable<IsoCategoryResponse>> GetAllIsoCategoriesAsync(CancellationToken cancellationToken = default);
    Task<IsoCategoryResponse?> GetCategoryByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<int> CreateIsoCategoryAsync(CreateIsoCategoryRequest request, CancellationToken cancellationToken = default);
    Task<bool> UpdateCategoryAsync(int id, UpdateIsoCategoryRequest request, CancellationToken cancellationToken = default);
    Task<bool> DeleteCategoryAsync(int id, string updateBy, CancellationToken cancellationToken = default);
}
