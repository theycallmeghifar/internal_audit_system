using Aldis.Api.Security;
using Aldis.Application;
using Aldis.Application.Interfaces.Services;
using Aldis.Infrastructure;
using Aldis.Persistence;
using Microsoft.OpenApi.Models;

try
{
    var builder = WebApplication.CreateBuilder(args);

    // Add services to the container.
    builder.Services.AddControllers();
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(options =>
    {
        options.SwaggerDoc("v1", new OpenApiInfo
        {
            Title = "Aldis Internal Audit System API",
            Version = "v1",
            Description = "Backend API for Aldis Internal Audit System"
        });

        // Autentikasi JWT Bearer
        options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
        {
            Name = "Authorization",
            Type = SecuritySchemeType.Http,
            Scheme = "Bearer",
            BearerFormat = "JWT",
            In = ParameterLocation.Header,
            Description = "Masukkan token JWT hasil dari login /api/auth/login"
        });

        options.AddSecurityRequirement(new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
                },
                Array.Empty<string>()
            }
        });

        // Identitas sementara (belum ada login): klik "Authorize" lalu isi id user, mis. 1.
        options.AddSecurityDefinition("UserId", new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.ApiKey,
            In = ParameterLocation.Header,
            Name = HeaderCurrentUserService.HeaderName,
            Description = "Id user yang sedang bertindak (tabel users). Contoh: 1"
        });

        options.AddSecurityRequirement(new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "UserId" }
                },
                Array.Empty<string>()
            }
        });

        // Menampilkan field input X-User-Id langsung di form parameter setiap endpoint Swagger
        options.OperationFilter<UserIdHeaderOperationFilter>();
    });

    // Add CORS
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("AllowAll", policy =>
        {
            policy.AllowAnyOrigin()
                  .AllowAnyMethod()
                  .AllowAnyHeader();
        });
    });

    // Clean Architecture Layer Registrations
    builder.Services.AddHttpContextAccessor();
    builder.Services.AddScoped<ICurrentUserService, HeaderCurrentUserService>();

    var jwtOptions = new Aldis.Application.Services.JwtOptions
    {
        Secret = builder.Configuration["Jwt:Secret"] ?? "ALDIS_INTERNAL_AUDIT_SUPER_SECRET_KEY_2026_SECURITY_KEY_999",
        Issuer = builder.Configuration["Jwt:Issuer"] ?? "AldisApi",
        Audience = builder.Configuration["Jwt:Audience"] ?? "AldisClient",
        ExpiryDays = int.TryParse(builder.Configuration["Jwt:ExpiryDays"], out var expDays) ? expDays : 7
    };
    builder.Services.AddSingleton(jwtOptions);

    builder.Services.AddApplication();
    builder.Services.AddPersistence(builder.Configuration);

    var smtpOptions = new Aldis.Infrastructure.Email.SmtpOptions
    {
        Host = builder.Configuration["Smtp:Host"] ?? "smtp.gmail.com",
        Port = int.TryParse(builder.Configuration["Smtp:Port"], out var port) ? port : 587,
        SenderEmail = builder.Configuration["Smtp:SenderEmail"] ?? "business.lastminutecode@gmail.com",
        SenderName = builder.Configuration["Smtp:SenderName"] ?? "ALDIS Internal Audit System",
        AppPassword = builder.Configuration["Smtp:AppPassword"] ?? "fycg csjc xpnp wtje"
    };

    builder.Services.AddInfrastructure(
        builder.Configuration["Storage:RootPath"]
        ?? Path.Combine(builder.Environment.ContentRootPath, "App_Data", "uploads"),
        smtpOptions);

    var app = builder.Build();

    // Automatically apply database migrations on startup
    try
    {
        await app.Services.ApplyMigrationsAsync();
    }
    catch (Exception ex)
    {
        Console.WriteLine($"[DB MIGRATION WARN] {ex.Message}");
    }

    // Configure the HTTP request pipeline.
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "Aldis API v1");
        options.RoutePrefix = "swagger";
    });

    app.MapGet("/", () => Results.Redirect("/swagger/index.html"))
       .ExcludeFromDescription();

    app.UseCors("AllowAll");

    if (!app.Environment.IsDevelopment())
    {
        app.UseHttpsRedirection();
    }

    app.UseAuthorization();

    app.MapControllers();

    app.Run();
}
catch (Exception ex)
{
    var errorLog = $"[FATAL CRASH {DateTime.Now}]\n{ex}\n\n";
    try
    {
        File.AppendAllText(@"C:\ALDISDEV\ALDISBE\startup_crash.txt", errorLog);
    }
    catch { }
    Console.WriteLine(errorLog);
    throw;
}
