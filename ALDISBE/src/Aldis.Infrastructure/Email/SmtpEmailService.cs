using System.Net;
using System.Net.Mail;
using Aldis.Application.Interfaces.Services;

namespace Aldis.Infrastructure.Email;

public class SmtpOptions
{
    public string Host { get; set; } = "smtp.gmail.com";
    public int Port { get; set; } = 587;
    public string SenderEmail { get; set; } = "business.lastminutecode@gmail.com";
    public string SenderName { get; set; } = "ALDIS Internal Audit System";
    public string AppPassword { get; set; } = "fycg csjc xpnp wtje";
}

public class SmtpEmailService : IEmailService
{
    private readonly SmtpOptions _options;

    public SmtpEmailService(SmtpOptions options)
    {
        _options = options;
    }

    public async Task SendWelcomeEmailAsync(string toEmail, string fullName, string defaultPassword, CancellationToken cancellationToken = default)
    {
        var subject = "[ALDIS] Akun Internal Audit System Anda Telah Dibuat";
        var body = $@"
<!DOCTYPE html>
<html>
<head>
    <style>
        body {{ font-family: Arial, sans-serif; background-color: #f4f6f9; color: #333; margin: 0; padding: 20px; }}
        .container {{ max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }}
        .header {{ border-bottom: 2px solid #3f6ad8; padding-bottom: 15px; margin-bottom: 20px; }}
        .header h2 {{ color: #3f6ad8; margin: 0; font-size: 22px; }}
        .content {{ line-height: 1.6; font-size: 14px; }}
        .badge {{ display: inline-block; background: #e0f2fe; color: #0369a1; padding: 10px 18px; border-radius: 6px; font-size: 18px; font-weight: bold; letter-spacing: 1px; margin: 15px 0; }}
        .footer {{ margin-top: 30px; font-size: 12px; color: #777; border-top: 1px solid #eee; padding-top: 15px; }}
    </style>
</head>
<body>
    <div class='container'>
        <div class='header'>
            <h2>ALDIS Internal Audit System</h2>
        </div>
        <div class='content'>
            <p>Halo <strong>{WebUtility.HtmlEncode(fullName)}</strong>,</p>
            <p>Akun Anda di <strong>ALDIS Internal Audit System</strong> telah berhasil didaftarkan.</p>
            <p>Silakan gunakan kredensial berikut untuk masuk ke sistem:</p>
            <p><strong>Email:</strong> {WebUtility.HtmlEncode(toEmail)}<br/>
            <strong>Password Sementara:</strong></p>
            <div class='badge'>{WebUtility.HtmlEncode(defaultPassword)}</div>
            <p style='color: #dc2626;'><em>Penting: Demi keamanan, silakan segera ganti password Anda setelah berhasil masuk atau gunakan fitur Lupa Password.</em></p>
        </div>
        <div class='footer'>
            <p>Email ini dikirim otomatis oleh ALDIS System via Google SMTP. Harap jangan membalas email ini.</p>
        </div>
    </div>
</body>
</html>";

        await SendEmailInternalAsync(toEmail, subject, body);
    }

    public async Task SendPasswordResetOtpAsync(string toEmail, string fullName, string otpCode, CancellationToken cancellationToken = default)
    {
        var subject = $"[ALDIS] Kode Verifikasi Reset Password: {otpCode}";
        var body = $@"
<!DOCTYPE html>
<html>
<head>
    <style>
        body {{ font-family: Arial, sans-serif; background-color: #f4f6f9; color: #333; margin: 0; padding: 20px; }}
        .container {{ max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 30px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }}
        .header {{ border-bottom: 2px solid #3f6ad8; padding-bottom: 15px; margin-bottom: 20px; }}
        .header h2 {{ color: #3f6ad8; margin: 0; font-size: 22px; }}
        .content {{ line-height: 1.6; font-size: 14px; }}
        .otp-box {{ text-align: center; margin: 25px 0; }}
        .otp-code {{ display: inline-block; background: #1e293b; color: #38bdf8; padding: 14px 28px; border-radius: 8px; font-size: 32px; font-weight: bold; letter-spacing: 8px; }}
        .footer {{ margin-top: 30px; font-size: 12px; color: #777; border-top: 1px solid #eee; padding-top: 15px; }}
    </style>
</head>
<body>
    <div class='container'>
        <div class='header'>
            <h2>Reset Password ALDIS</h2>
        </div>
        <div class='content'>
            <p>Halo <strong>{WebUtility.HtmlEncode(fullName)}</strong>,</p>
            <p>Kami menerima permintaan untuk mereset kata sandi akun ALDIS Anda. Masukkan kode verifikasi 6-digit berikut pada halaman reset password:</p>
            <div class='otp-box'>
                <div class='otp-code'>{WebUtility.HtmlEncode(otpCode)}</div>
            </div>
            <p>Kode ini berlaku selama <strong>10 menit</strong>. Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini.</p>
        </div>
        <div class='footer'>
            <p>Email ini dikirim otomatis oleh ALDIS System via Google SMTP. Harap jangan membalas email ini.</p>
        </div>
    </div>
</body>
</html>";

        await SendEmailInternalAsync(toEmail, subject, body);
    }

    private async Task SendEmailInternalAsync(string toEmail, string subject, string htmlBody)
    {
        Console.WriteLine($"[SMTP] Attempting to send email to {toEmail} via {_options.Host}:{_options.Port} with subject '{subject}'...");

        if (string.IsNullOrWhiteSpace(_options.AppPassword))
        {
            Console.WriteLine($"[SMTP WARN] AppPassword belum dikonfigurasi di appsettings.json. Pengiriman email ke {toEmail} dilewati.");
            return;
        }

        try
        {
            using var client = new SmtpClient(_options.Host, _options.Port)
            {
                EnableSsl = true,
                UseDefaultCredentials = false,
                Credentials = new NetworkCredential(_options.SenderEmail, _options.AppPassword.Replace(" ", "").Trim()),
                DeliveryMethod = SmtpDeliveryMethod.Network
            };

            using var message = new MailMessage
            {
                From = new MailAddress(_options.SenderEmail, _options.SenderName),
                Subject = subject,
                Body = htmlBody,
                IsBodyHtml = true
            };

            message.To.Add(toEmail);

            await client.SendMailAsync(message);
            Console.WriteLine($"[SMTP SUCCESS] Email successfully sent to {toEmail}.");
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[SMTP ERROR] Failed to send email to {toEmail}: {ex.Message}");
        }
    }
}
