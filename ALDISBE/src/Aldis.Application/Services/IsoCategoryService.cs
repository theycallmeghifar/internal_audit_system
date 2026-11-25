using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.Categories;
using Aldis.Contracts.Common;

namespace Aldis.Application.Services;

public class IsoCategoryService : IIsoCategoryService
{
    private readonly IIsoCategoryRepository _isoCategoryRepository;

    public IsoCategoryService(IIsoCategoryRepository isoCategoryRepository)
    {
        _isoCategoryRepository = isoCategoryRepository;
    }

    public async Task<ApiResponse<IEnumerable<IsoCategoryResponse>>> GetAllIsoCategoriesAsync(CancellationToken cancellationToken = default)
    {
        var categories = await _isoCategoryRepository.GetAllIsoCategoriesAsync(cancellationToken);
        return ApiResponse<IEnumerable<IsoCategoryResponse>>.Ok(categories);
    }

    public async Task<ApiResponse<IsoCategoryResponse?>> GetCategoryByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var category = await _isoCategoryRepository.GetCategoryByIdAsync(id, cancellationToken);
        if (category == null)
            return ApiResponse<IsoCategoryResponse?>.Fail("Category not found.");

        return ApiResponse<IsoCategoryResponse?>.Ok(category);
    }

    public async Task<ApiResponse<int>> CreateIsoCategoryAsync(CreateIsoCategoryRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return ApiResponse<int>.Fail("Category name is required.");

        var newId = await _isoCategoryRepository.CreateIsoCategoryAsync(request, cancellationToken);
        return ApiResponse<int>.Ok(newId, "Category created successfully.");
    }

    public async Task<ApiResponse<bool>> UpdateCategoryAsync(int id, UpdateIsoCategoryRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return ApiResponse<bool>.Fail("Category name is required.");

        var success = await _isoCategoryRepository.UpdateCategoryAsync(id, request, cancellationToken);
        if (!success)
            return ApiResponse<bool>.Fail("Failed to update category or category not found.");

        return ApiResponse<bool>.Ok(true, "Category updated successfully.");
    }

    public async Task<ApiResponse<bool>> DeleteCategoryAsync(int id, string updateBy, CancellationToken cancellationToken = default)
    {
        var success = await _isoCategoryRepository.DeleteCategoryAsync(id, updateBy, cancellationToken);
        if (!success)
            return ApiResponse<bool>.Fail("Failed to delete category or category not found.");

        return ApiResponse<bool>.Ok(true, "Category deleted successfully.");
    }
}
