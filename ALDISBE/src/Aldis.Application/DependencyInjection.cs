using Aldis.Application.Interfaces.Services;
using Aldis.Application.Services;
using Microsoft.Extensions.DependencyInjection;

namespace Aldis.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IPasswordHasher, PasswordHasher>();
        services.AddScoped<ITokenService, JwtTokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IDepartmentService, DepartmentService>();
        services.AddScoped<IIsoCategoryService, IsoCategoryService>();
        services.AddScoped<IIsoStandardService, IsoStandardService>();
        services.AddScoped<IActivityLogService, ActivityLogService>();
        services.AddScoped<IAuditService, AuditService>();

        return services;
    }
}
