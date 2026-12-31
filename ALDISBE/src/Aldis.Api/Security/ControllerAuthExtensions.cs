using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.Common;
using Aldis.Domain.Constants;
using Microsoft.AspNetCore.Mvc;

namespace Aldis.Api.Security;

public static class ControllerAuthExtensions
{
    public static async Task<ActionResult?> EnsureAuthenticatedAsync(
        this ControllerBase controller,
        ICurrentUserService currentUserService,
        IUserRepository userRepository,
        CancellationToken cancellationToken)
    {
        if (currentUserService.UserId is not int userId)
            return controller.Unauthorized(ApiResponse<object>.Fail("Sesi pengguna tidak valid. Silakan login kembali.", "UNAUTHORIZED"));

        var user = await userRepository.GetUserByIdAsync(userId, cancellationToken);
        if (user is null || !user.IsActive)
            return controller.Unauthorized(ApiResponse<object>.Fail("Sesi pengguna tidak valid atau user sudah tidak aktif.", "UNAUTHORIZED"));

        return null;
    }

    public static async Task<ActionResult?> EnsureAdministratorAsync(
        this ControllerBase controller,
        ICurrentUserService currentUserService,
        IUserRepository userRepository,
        CancellationToken cancellationToken)
    {
        if (currentUserService.UserId is not int userId)
            return controller.Unauthorized(ApiResponse<object>.Fail("Sesi pengguna tidak valid. Silakan login kembali.", "UNAUTHORIZED"));

        var user = await userRepository.GetUserByIdAsync(userId, cancellationToken);
        if (user is null || !user.IsActive)
            return controller.Unauthorized(ApiResponse<object>.Fail("Sesi pengguna tidak valid atau user sudah tidak aktif.", "UNAUTHORIZED"));

        if (!string.Equals(user.Role?.Trim(), UserRoles.Administrator, StringComparison.OrdinalIgnoreCase))
            return controller.StatusCode(StatusCodes.Status403Forbidden, ApiResponse<object>.Fail("Hanya Administrator yang dapat mengakses fitur ini.", "FORBIDDEN"));

        return null;
    }
}
