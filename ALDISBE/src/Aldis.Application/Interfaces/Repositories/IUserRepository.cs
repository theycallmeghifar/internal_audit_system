using Aldis.Contracts.Auth;
using Aldis.Contracts.Users;

namespace Aldis.Application.Interfaces.Repositories;

public interface IUserRepository
{
    Task<IEnumerable<UserResponse>> GetAllUsersAsync(CancellationToken cancellationToken = default);
    Task<UserResponse?> GetUserByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<int> CreateUserAsync(CreateUserRequest request, string? passwordHash = null, CancellationToken cancellationToken = default);
    Task<bool> UpdateUserAsync(int id, UpdateUserRequest request, CancellationToken cancellationToken = default);
    Task<bool> DeleteUserAsync(int id, string updateBy, CancellationToken cancellationToken = default);
    Task<UserAuthRecord?> GetUserByEmailAsync(string email, CancellationToken cancellationToken = default);
    Task<bool> UpdatePasswordAsync(int userId, string passwordHash, CancellationToken cancellationToken = default);
    Task<bool> SetPasswordResetOtpAsync(string email, string otp, DateTime expiry, CancellationToken cancellationToken = default);
    Task<bool> VerifyPasswordResetOtpAsync(string email, string otp, CancellationToken cancellationToken = default);
    Task<bool> ResetPasswordAsync(string email, string otp, string newPasswordHash, CancellationToken cancellationToken = default);
}
