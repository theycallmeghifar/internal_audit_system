namespace Aldis.Application.Interfaces.Services;

public interface IEmailService
{
    Task SendWelcomeEmailAsync(string toEmail, string fullName, string defaultPassword, CancellationToken cancellationToken = default);
    Task SendPasswordResetOtpAsync(string toEmail, string fullName, string otpCode, CancellationToken cancellationToken = default);
}
