# Architecture

> ALDIS-BL-001 | AKB v1.0.0 | Stage 07 static review completed | Static inspection only. Paths relative to repository root.

## Backend
Clean Architecture accepted in `ALDISBE/docs/ADR/ADR-001-Solution-Architecture.md`. Request -> controller -> application service/interface -> repository/interface -> PostgreSQL; contracts shared through DTOs. Domain holds entities/constants. Infrastructure handles SMTP and local storage. DI registrations in Application, Persistence, Infrastructure `DependencyInjection.cs` and API `Program.cs`.
### Direct project references (csproj)
| Project | References |
|---|---|
| Aldis.Api | Aldis.Application, Aldis.Contracts, Aldis.Domain, Aldis.Infrastructure, Aldis.Persistence |
| Aldis.Application | Aldis.Domain, Aldis.Contracts |
| Aldis.Contracts | Aldis.Domain |
| Aldis.Domain | None |
| Aldis.Infrastructure | Aldis.Domain, Aldis.Application |
| Aldis.Persistence | Aldis.Domain, Aldis.Application |
## Frontend
`ALDISFE/src/app/(auth)` login/recovery; `(system)` audit, calendar, category, dashboard, department, finding, log, standard, user. Client components alongside page.tsx. `src/lib/api/client.ts` builds JSON headers with bearer token and X-User-Id, parses HTTP and success/message/data; `src/lib/auth.ts` auth utilities. Reuse common UI and layouts. API DTO changes must trace FE callers and TS types.
## API routes
Controller routes use `api/[controller]`. Below are literal HTTP attributes; prefix is controller name without Controller. All paths relative to `ALDISBE/src/Aldis.Api/Controllers/`.

### ActivityLogController.cs
- `[HttpGet]`
- `[HttpPost]`

### AuditController.cs
- `[HttpGet]`
- `[HttpGet("findings")]`
- `[HttpGet("{id:int}")]`
- `[HttpPost]`
- `[HttpPut("{id:int}")]`
- `[HttpPost("{id:int}/start")]`
- `[HttpPut("{id:int}/checksheet")]`
- `[HttpPost("{id:int}/checksheet/submit")]`
- `[HttpPost("{id:int}/improvement")]`
- `[HttpPost("{id:int}/improvement/review")]`
- `[HttpGet("{id:int}/summary")]`
- `[HttpGet("attachments/{attachmentId:int}")]`

### AuthController.cs
- `[HttpPost("login")]`
- `[HttpPost("forgot-password")]`
- `[HttpPost("verify-otp")]`
- `[HttpPost("reset-password")]`
- `[HttpPost("change-password")]`

### DepartmentController.cs
- `[HttpGet]`
- `[HttpGet("{id:int}")]`
- `[HttpPost]`
- `[HttpPut("{id:int}")]`
- `[HttpDelete("{id:int}")]`

### IsoCategoryController.cs
- `[HttpGet]`
- `[HttpGet("{id:int}")]`
- `[HttpPost]`
- `[HttpPut("{id:int}")]`
- `[HttpDelete("{id:int}")]`

### IsoStandardController.cs
- `[HttpGet]`
- `[HttpGet("{id:int}")]`
- `[HttpPost]`
- `[HttpPut("{id:int}")]`
- `[HttpDelete("{id:int}")]`

### UserController.cs
- `[HttpGet]`
- `[HttpGet("{id:int}")]`
- `[HttpPost]`
- `[HttpPut("{id:int}")]`
- `[HttpDelete("{id:int}")]`
## Contract and identity
`ALDISBE/src/Aldis.Contracts/Common/ApiResponse.cs`: Success, Message, Data, ErrorCode, Errors; error codes VALIDATION, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, CONFLICT. FE parser currently consumes success/message/data; do not assume error details propagated. `HeaderCurrentUserService.cs` validates bearer token then falls back to caller-provided header/query identity; security risk, not a recommended pattern. See [constraints](06-critical-constraints.md).
