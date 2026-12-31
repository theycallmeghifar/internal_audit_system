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

            var authHeader = httpContext.Request.Headers["Authorization"].FirstOrDefault();
            if (string.IsNullOrWhiteSpace(authHeader) || !authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                return null;

            var token = authHeader.Substring("Bearer ".Length).Trim();
            var principal = _tokenService.ValidateToken(token);
            return principal is not null && principal.UserId > 0 ? principal.UserId : null;
        }
    }
}
