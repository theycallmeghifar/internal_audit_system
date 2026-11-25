using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.Common;
using Aldis.Contracts.Users;

namespace Aldis.Application.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IEmailService _emailService;

    public UserService(
        IUserRepository userRepository,
        IPasswordHasher passwordHasher,
        IEmailService emailService)
    {
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
        _emailService = emailService;
    }

    public async Task<ApiResponse<IEnumerable<UserResponse>>> GetAllUsersAsync(CancellationToken cancellationToken = default)
    {
        var users = await _userRepository.GetAllUsersAsync(cancellationToken);
        return ApiResponse<IEnumerable<UserResponse>>.Ok(users);
    }

    public async Task<ApiResponse<UserResponse?>> GetUserByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetUserByIdAsync(id, cancellationToken);
        if (user == null)
            return ApiResponse<UserResponse?>.Fail("User not found.");

        return ApiResponse<UserResponse?>.Ok(user);
    }

    public async Task<ApiResponse<int>> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.EmployeeId))
            return ApiResponse<int>.Fail("Employee ID is required.");

        if (string.IsNullOrWhiteSpace(request.Fullname))
            return ApiResponse<int>.Fail("Fullname is required.");

        if (string.IsNullOrWhiteSpace(request.Email))
            return ApiResponse<int>.Fail("Email is required.");

        if (request.DepartmentId <= 0)
            request.DepartmentId = null;

        // Default password: ALDIS#{EmployeeId}
        var defaultPassword = $"ALDIS#{request.EmployeeId.Trim()}";
        var passwordHash = _passwordHasher.Hash(defaultPassword);

        var newId = await _userRepository.CreateUserAsync(request, passwordHash, cancellationToken);

        // Kirim email notifikasi ke user baru via Google SMTP
        _ = Task.Run(async () =>
        {
            try
            {
                await _emailService.SendWelcomeEmailAsync(request.Email.Trim(), request.Fullname.Trim(), defaultPassword);
            }
            catch
            {
                // Background dispatch error handled in SmtpEmailService logger
            }
        });

        return ApiResponse<int>.Ok(newId, "User created successfully.");
    }

    public async Task<ApiResponse<bool>> UpdateUserAsync(int id, UpdateUserRequest request, CancellationToken cancellationToken = default)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(request.EmployeeId))
                return ApiResponse<bool>.Fail("Employee ID is required.");

            if (string.IsNullOrWhiteSpace(request.Fullname))
                return ApiResponse<bool>.Fail("Fullname is required.");

            if (string.IsNullOrWhiteSpace(request.Email))
                return ApiResponse<bool>.Fail("Email is required.");

            if (request.DepartmentId <= 0)
                request.DepartmentId = null;

            var success = await _userRepository.UpdateUserAsync(id, request, cancellationToken);
            if (!success)
                return ApiResponse<bool>.Fail("Failed to update user or user not found.");

            return ApiResponse<bool>.Ok(true, "User updated successfully.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error updating user: {ex.Message}");
        }
    }

    public async Task<ApiResponse<bool>> DeleteUserAsync(int id, string updateBy, CancellationToken cancellationToken = default)
    {
        try
        {
            var success = await _userRepository.DeleteUserAsync(id, updateBy, cancellationToken);
            if (!success)
                return ApiResponse<bool>.Fail("Failed to delete user or user not found.");

            return ApiResponse<bool>.Ok(true, "User deleted successfully.");
        }
        catch (Exception ex)
        {
            return ApiResponse<bool>.Fail($"Error deleting user: {ex.Message}");
        }
    }
}
