using Aldis.Application.Interfaces.Repositories;
using Aldis.Application.Interfaces.Services;
using Aldis.Contracts.ActivityLogs;
using Aldis.Contracts.Auth;
using Aldis.Contracts.Common;
using Aldis.Contracts.Users;

namespace Aldis.Application.Services;

public class AuthService : IAuthService
{
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ITokenService _tokenService;
    private readonly IEmailService _emailService;
    private readonly IActivityLogRepository _activityLogRepository;

    public AuthService(
        IUserRepository userRepository,
        IPasswordHasher hasher,
        ITokenService tokenService,
        IEmailService emailService,
        IActivityLogRepository activityLogRepository)
    {
        _userRepository = userRepository;
        _passwordHasher = hasher;
        _tokenService = tokenService;
        _emailService = emailService;
        _activityLogRepository = activityLogRepository;
    }

    public async Task<ApiResponse<LoginResponse>> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
            return ApiResponse<LoginResponse>.Fail("Email wajib diisi.");

        if (string.IsNullOrWhiteSpace(request.Password))
            return ApiResponse<LoginResponse>.Fail("Password wajib diisi.");

        var record = await _userRepository.GetUserByEmailAsync(request.Email.Trim(), cancellationToken);
        if (record is null || !record.User.IsActive)
            return ApiResponse<LoginResponse>.Fail("Email atau password tidak sesuai.");

        var defaultPassword = $"ALDIS#{record.User.EmployeeId.Trim()}";
        bool passwordMatches = false;

        if (string.IsNullOrEmpty(record.PasswordHash))
        {
            // User lama belum punya hash, cek dengan default password ALDIS#NIK
            if (request.Password == defaultPassword)
            {
                passwordMatches = true;
                // Upgrade hash di database secara otomatis
                var newHash = _passwordHasher.Hash(defaultPassword);
                await _userRepository.UpdatePasswordAsync(record.User.Id, newHash, cancellationToken);
            }
        }
        else
        {
            passwordMatches = _passwordHasher.Verify(request.Password, record.PasswordHash);

            // Fallback jika belum sempat upgrade
            if (!passwordMatches && request.Password == defaultPassword)
            {
                passwordMatches = true;
                var newHash = _passwordHasher.Hash(defaultPassword);
                await _userRepository.UpdatePasswordAsync(record.User.Id, newHash, cancellationToken);
            }
        }

        if (!passwordMatches)
            return ApiResponse<LoginResponse>.Fail("Email atau password tidak sesuai.");

        var tokenClaim = new TokenUserClaim
        {
            UserId = record.User.Id,
            EmployeeId = record.User.EmployeeId,
            Email = record.User.Email,
            Fullname = record.User.Fullname,
            Role = record.User.Role ?? "User"
        };

        var token = _tokenService.GenerateToken(tokenClaim);

        var response = new LoginResponse
        {
            Token = token,
            User = record.User
        };

        _ = Task.Run(async () =>
        {
            try
            {
                await _activityLogRepository.CreateActivityLogAsync(new CreateActivityLogRequest
                {
                    UserId = record.User.Id,
                    Activity = $"User {record.User.Fullname} ({record.User.Email}) successfully logged into the system.",
                    CreatedBy = record.User.Fullname
                });
            }
            catch
            {
            }
        });

        return ApiResponse<LoginResponse>.Ok(response, "Login berhasil.");
    }

    public async Task<ApiResponse<UserResponse?>> GetCurrentUserAsync(int userId, CancellationToken cancellationToken = default)
    {
        var user = await _userRepository.GetUserByIdAsync(userId, cancellationToken);
        if (user is null || !user.IsActive)
            return ApiResponse<UserResponse?>.Fail("Sesi pengguna tidak valid atau user sudah tidak aktif.", "UNAUTHORIZED");

        return ApiResponse<UserResponse?>.Ok(user);
    }

    public async Task<ApiResponse<bool>> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
            return ApiResponse<bool>.Fail("Email wajib diisi.");

        var record = await _userRepository.GetUserByEmailAsync(request.Email.Trim(), cancellationToken);
        if (record is null || !record.User.IsActive)
        {
            // Demi keamanan pesan tetap informatif
            return ApiResponse<bool>.Fail("Email tidak terdaftar dalam sistem.");
        }

        // Generate 6 digit OTP acak
        var otpCode = Random.Shared.Next(100000, 999999).ToString();
        var expiry = DateTime.UtcNow.AddMinutes(10);

        await _userRepository.SetPasswordResetOtpAsync(record.User.Email, otpCode, expiry, cancellationToken);

        // Kirim email OTP via Google SMTP
        await _emailService.SendPasswordResetOtpAsync(record.User.Email, record.User.Fullname, otpCode, cancellationToken);

        return ApiResponse<bool>.Ok(true, "Kode verifikasi 6-digit telah dikirim ke email Anda.");
    }

    public async Task<ApiResponse<bool>> VerifyOtpAsync(VerifyOtpRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Otp))
            return ApiResponse<bool>.Fail("Email dan kode verifikasi wajib diisi.");

        var isValid = await _userRepository.VerifyPasswordResetOtpAsync(request.Email.Trim(), request.Otp.Trim(), cancellationToken);
        if (!isValid)
            return ApiResponse<bool>.Fail("Kode verifikasi tidak sesuai atau sudah kadaluarsa.");

        return ApiResponse<bool>.Ok(true, "Kode verifikasi valid.");
    }

    public async Task<ApiResponse<bool>> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
            return ApiResponse<bool>.Fail("Email wajib diisi.");

        if (string.IsNullOrWhiteSpace(request.Otp))
            return ApiResponse<bool>.Fail("Kode verifikasi wajib diisi.");

        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 8)
            return ApiResponse<bool>.Fail("Password baru minimal 8 karakter.");

        if (request.NewPassword != request.ConfirmPassword)
            return ApiResponse<bool>.Fail("Konfirmasi password tidak sama.");

        var newHash = _passwordHasher.Hash(request.NewPassword);
        var success = await _userRepository.ResetPasswordAsync(request.Email.Trim(), request.Otp.Trim(), newHash, cancellationToken);

        if (!success)
            return ApiResponse<bool>.Fail("Gagal mereset password. Pastikan kode verifikasi sesuai dan belum kadaluarsa.");

        return ApiResponse<bool>.Ok(true, "Password berhasil diubah. Silakan masuk dengan password baru.");
    }

    public async Task<ApiResponse<bool>> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.CurrentPassword))
            return ApiResponse<bool>.Fail("Password saat ini wajib diisi.");

        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 8)
            return ApiResponse<bool>.Fail("Password baru minimal 8 karakter.");

        if (request.NewPassword != request.ConfirmPassword)
            return ApiResponse<bool>.Fail("Konfirmasi password tidak sama.");

        var user = await _userRepository.GetUserByIdAsync(userId, cancellationToken);
        if (user is null || !user.IsActive)
            return ApiResponse<bool>.Fail("User tidak ditemukan atau tidak aktif.");

        var record = await _userRepository.GetUserByEmailAsync(user.Email, cancellationToken);
        if (record is null)
            return ApiResponse<bool>.Fail("User tidak ditemukan.");

        var defaultPassword = $"ALDIS#{record.User.EmployeeId.Trim()}";
        bool currentMatches = string.IsNullOrEmpty(record.PasswordHash)
            ? request.CurrentPassword == defaultPassword
            : _passwordHasher.Verify(request.CurrentPassword, record.PasswordHash) || request.CurrentPassword == defaultPassword;

        if (!currentMatches)
            return ApiResponse<bool>.Fail("Password saat ini tidak sesuai.");

        var newHash = _passwordHasher.Hash(request.NewPassword);
        var updated = await _userRepository.UpdatePasswordAsync(userId, newHash, cancellationToken);
        if (!updated)
            return ApiResponse<bool>.Fail("Gagal mengubah password.");

        _ = Task.Run(async () =>
        {
            try
            {
                await _activityLogRepository.CreateActivityLogAsync(new CreateActivityLogRequest
                {
                    UserId = userId,
                    Activity = $"User {user.Fullname} ({user.Email}) changed their password.",
                    CreatedBy = user.Fullname
                });
            }
            catch
            {
            }
        });

        return ApiResponse<bool>.Ok(true, "Password berhasil diubah.");
    }
}
