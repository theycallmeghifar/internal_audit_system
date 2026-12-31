# Critical constraints

> ALDIS-BL-001 | AKB v1.0.0 | Stage 07 static review completed | Static inspection only. Paths relative to repository root.

## Non-negotiable existing architecture
No Dynamic Form Builder; individual business forms. No unnecessary project, circular dependency, SQL in controller or business logic in UI. Preserve Clean Architecture ADR and existing contracts. No silent changes to audit lifecycle, permissions, activity logs, attachments or database semantics.
## Safety and evidence
No destructive SQL, production mutation, secret exposure, credential changes or deployment without approval. Do not copy data rows or password hashes from baseline. Do not treat source-derived behavior as approved business requirement. Historical approval/test coverage incomplete; label UNVERIFIED. Resolve conflicts with user. Source and database modifications outside documentation scope.
## Risk register (static, not exploit-tested)
| Risk | Evidence / action |
|---|---|
| Identity fallback | `ALDISBE/src/Aldis.Api/Security/HeaderCurrentUserService.cs`: caller header/query fallback after bearer handling; assess authorization bypass before production. |
| CORS | `ALDISBE/src/Aldis.Api/Program.cs`: AllowAnyOrigin/Method/Header; review production policy. |
| Startup migration | Program.cs calls ApplyMigrationsAsync; migration extension retries direct migration; startup catch requires review. Avoid unintended DB writes. |
| Sensitive configuration | Review config and hardcoded fallback; never reproduce values. Rotate active exposed credentials. |
| OTP expiry | SQL sp_verify_password_reset_otp and sp_reset_password include additional 12-hour fallback; assess security and timezone behavior. |
| Version mismatch | Target PostgreSQL 14 vs dump 17.6; test compatibility. |
| Deployment | Ubuntu/Docker target confirmed, actual deployment configuration not verified. |
| Tests | Automated testing confirmed by user, framework and files unverified. |
| Historical gaps | Next JS chat incomplete; do not invent decisions or testing. |
## Documentation precedence
Actual code/schema for implementation; confirmed requirements for intended behavior; existing docs for standards; JPM workflow adapted with user approval. Existing ALDISBE docs retained until reconciliation and final approval. Do not silently resolve contradictory sources. See [workflow](05-development-workflow.md).
