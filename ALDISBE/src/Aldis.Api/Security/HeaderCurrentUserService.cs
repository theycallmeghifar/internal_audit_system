using Aldis.Application.Interfaces.Services;

namespace Aldis.Api.Security;

/// <summary>
/// Membaca identitas pemanggil dari header Authorization: Bearer {token} (JWT)
/// Fallback: header X-User-Id atau query string ?userId= untuk kemudahan pengujian Swagger.
/// </summary>
public class HeaderCurrentUserService : ICurrentUserService
{
    public const string HeaderName = "X-User-Id";

    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ITokenService _tokenService;

    public HeaderCurrentUserService(IHttpContextAccessor httpContextAccessor, ITokenService tokenService)
    {
        _httpContextAccessor = httpContextAccessor;
        _tokenService = tokenService;
    }

    public int? UserId
    {
        get
        {
            var httpContext = _httpContextAccessor.HttpContext;
            if (httpContext is null)
                return null;

            // 1. Coba baca dari Authorization: Bearer <token>
            var authHeader = httpContext.Request.Headers["Authorization"].FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(authHeader) && authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            {
                var token = authHeader.Substring("Bearer ".Length).Trim();
                var principal = _tokenService.ValidateToken(token);
                if (principal is not null && principal.UserId > 0)
                    return principal.UserId;
            }

            // 2. Fallback: coba baca dari HTTP Header: X-User-Id
            var value = httpContext.Request.Headers[HeaderName].FirstOrDefault();

            // 3. Fallback: coba baca dari query string ?userId= atau ?x-user-id= (bantuan saat test di browser / Swagger)
            if (string.IsNullOrWhiteSpace(value))
            {
                value = httpContext.Request.Query["userId"].FirstOrDefault()
                     ?? httpContext.Request.Query["X-User-Id"].FirstOrDefault()
                     ?? httpContext.Request.Query["x-user-id"].FirstOrDefault();
            }

            return int.TryParse(value, out var id) && id > 0 ? id : null;
        }
    }
}
