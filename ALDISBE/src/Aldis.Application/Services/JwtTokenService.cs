using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aldis.Application.Interfaces.Services;

namespace Aldis.Application.Services;

public class JwtOptions
{
    public string Secret { get; set; } = "ALDIS_INTERNAL_AUDIT_SUPER_SECRET_KEY_2026_SECURITY_KEY_999";
    public string Issuer { get; set; } = "AldisApi";
    public string Audience { get; set; } = "AldisClient";
    public int ExpiryDays { get; set; } = 7;
}

public class JwtTokenService : ITokenService
{
    private readonly JwtOptions _options;

    public JwtTokenService(JwtOptions? options = null)
    {
        _options = options ?? new JwtOptions();
    }

    public string GenerateToken(TokenUserClaim user)
    {
        var header = new { alg = "HS256", typ = "JWT" };
        var now = DateTimeOffset.UtcNow;
        var exp = now.AddDays(_options.ExpiryDays).ToUnixTimeSeconds();

        var payload = new Dictionary<string, object>
        {
            { "iss", _options.Issuer },
            { "aud", _options.Audience },
            { "sub", user.UserId.ToString() },
            { "nameid", user.UserId.ToString() },
            { "employee_id", user.EmployeeId },
            { "email", user.Email },
            { "unique_name", user.Fullname },
            { "role", user.Role },
            { "iat", now.ToUnixTimeSeconds() },
            { "exp", exp }
        };

        var headerJson = JsonSerializer.Serialize(header);
        var payloadJson = JsonSerializer.Serialize(payload);

        var headerBase64 = Base64UrlEncode(Encoding.UTF8.GetBytes(headerJson));
        var payloadBase64 = Base64UrlEncode(Encoding.UTF8.GetBytes(payloadJson));

        var dataToSign = $"{headerBase64}.{payloadBase64}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_options.Secret));
        var signatureBytes = hmac.ComputeHash(Encoding.UTF8.GetBytes(dataToSign));
        var signatureBase64 = Base64UrlEncode(signatureBytes);

        return $"{dataToSign}.{signatureBase64}";
    }

    public TokenUserClaim? ValidateToken(string token)
    {
        if (string.IsNullOrWhiteSpace(token))
            return null;

        var parts = token.Split('.');
        if (parts.Length != 3)
            return null;

        var headerBase64 = parts[0];
        var payloadBase64 = parts[1];
        var signatureBase64 = parts[2];

        var dataToSign = $"{headerBase64}.{payloadBase64}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_options.Secret));
        var computedSig = hmac.ComputeHash(Encoding.UTF8.GetBytes(dataToSign));
        var expectedSigBase64 = Base64UrlEncode(computedSig);

        if (!CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(signatureBase64),
                Encoding.UTF8.GetBytes(expectedSigBase64)))
        {
            return null;
        }

        try
        {
            var payloadBytes = Base64UrlDecode(payloadBase64);
            var payloadJson = Encoding.UTF8.GetString(payloadBytes);
            using var doc = JsonDocument.Parse(payloadJson);
            var root = doc.RootElement;

            if (root.TryGetProperty("exp", out var expElement))
            {
                var exp = expElement.GetInt64();
                if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > exp)
                    return null;
            }
            else
            {
                return null;
            }

            if (!root.TryGetProperty("iss", out var issElement) || issElement.GetString() != _options.Issuer)
                return null;

            if (!root.TryGetProperty("aud", out var audElement) || audElement.GetString() != _options.Audience)
                return null;

            var userIdStr = root.TryGetProperty("sub", out var subProp) ? subProp.GetString() : null;
            if (!int.TryParse(userIdStr, out var userId))
                return null;

            return new TokenUserClaim
            {
                UserId = userId,
                EmployeeId = root.TryGetProperty("employee_id", out var empProp) ? empProp.GetString() ?? "" : "",
                Email = root.TryGetProperty("email", out var emailProp) ? emailProp.GetString() ?? "" : "",
                Fullname = root.TryGetProperty("unique_name", out var nameProp) ? nameProp.GetString() ?? "" : "",
                Role = root.TryGetProperty("role", out var roleProp) ? roleProp.GetString() ?? "" : ""
            };
        }
        catch
        {
            return null;
        }
    }

    private static string Base64UrlEncode(byte[] input)
    {
        return Convert.ToBase64String(input)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }

    private static byte[] Base64UrlDecode(string input)
    {
        var output = input.Replace('-', '+').Replace('_', '/');
        switch (output.Length % 4)
        {
            case 2: output += "=="; break;
            case 3: output += "="; break;
        }
        return Convert.FromBase64String(output);
    }
}
