using Aldis.Application.Interfaces.Services;
using Aldis.Infrastructure.Email;
using Aldis.Infrastructure.Storage;
using Microsoft.Extensions.DependencyInjection;

namespace Aldis.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        string storageRootPath,
        SmtpOptions smtpOptions)
    {
        services.AddSingleton<IFileStorage>(_ => new LocalFileStorage(storageRootPath));
        services.AddSingleton(smtpOptions);
        services.AddScoped<IEmailService, SmtpEmailService>();

        return services;
    }
}
