# Coding standards

> ALDIS-BL-001 | AKB v1.0.0 | Stage 07 static review completed | Static inspection only. Paths relative to repository root.

## Existing backend rules
Source: `ALDISBE/docs/02-Development-Standards.md`, `docs/prompt_agent.md` under ALDISBE. Preserve SRP, OCP, DI, interface-based programming, async and repository pattern. Unit of Work and CQRS are future ideas, not mandatory implemented patterns. Business logic in Application, no SQL/EF in controller, controller ~50 lines guideline not hard limit. One responsibility per folder; no arbitrary Utils inside features. No unnecessary projects.
Naming: `<Entity>Entity`, `I<Entity>Repository`, `<Entity>Repository`, `I<Entity>Service`, `<Entity>Service`, `<Entity>Controller`, `Create<Entity>Request`, `Update<Entity>Request`, `<Entity>Response`. Preserve actual existing names when extending. Nullable enabled in projects; validate null/empty and cancellation/async patterns in actual callers. Do not introduce unrelated refactors.
## Frontend
Preserve App Router and page/client separation. Reuse `ALDISFE/src/components/common/UiStandards.tsx`, `ModalPortal.tsx`, `PageBlockLoading.tsx`, `Select2Initializer.tsx`, `src/components/layouts/TemplateScripts.tsx`, `src/lib/ui/alerts.ts`, `src/lib/ui/presentation.ts`, `src/lib/api/client.ts`. Inspect actual props before reuse. Preserve TypeScript contracts, loading/error states, existing UI and permission checks. Do not replace UI framework or redesign without approval. Server/client boundaries and browser-only APIs must remain valid.
## Database and API
Use existing repository strategy per domain. New functions via EF migration with reversible Down; PL/pgSQL mutation exception/subtransaction pattern per existing standard. Preserve DTO/response semantics, validation, status codes, audit fields, permissions and transaction boundaries. No new code comments unless requested (proposed JPM adaptation; preserve existing comments).
## Git and verification
Existing standard: one feature one branch, PR and review, update docs every sprint, ADR for architecture changes. Report CREATE/MODIFY/DELETE and actual build result. Backend `dotnet clean`, `dotnet build` from ALDISBE. FE `npm run lint`, `npm run build` from ALDISFE (scripts verified). Test commands depend on actual test framework; no test script in FE package manifest. Do not claim tests passed without evidence.
