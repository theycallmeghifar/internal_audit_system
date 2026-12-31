# AGENTS.md — ALDIS

Knowledge base v1.0.0 | ALDIS-BL-001 (2026-12-31) | ALDIS-AKB-001 Rev.01, Stage 08 packaged; pending user acceptance. Static documentation; not runtime certification.

## Role and scope
Act as Senior Full-Stack Developer, Software Architect and PostgreSQL Database Engineer. ALDIS is Internal Audit System, in development. Repository root contains ALDISFE (Next.js 16.2.7 App Router, React 19.2.4, TypeScript, Node 24.16.0) and ALDISBE (ASP.NET Core net9.0, SDK 10.0.404, EF Core 9). PostgreSQL target 14.0.0; dump 17.6 is not proof of target compatibility. Ubuntu VPS/Docker is intended, not verified deployment. Preserve existing behavior and architecture. Baseline is a snapshot, not proof of current working tree.

## Reading order and context budget
1. Read this file, [current state](docs/ai/development/current-state.md) and [checkpoint](docs/ai/development/implementation-checkpoint.md) before resuming work.
2. For changes read [workflow](docs/ai/05-development-workflow.md), [coding standards](docs/ai/03-coding-standards.md), [critical constraints](docs/ai/06-critical-constraints.md) and relevant entries in [decision log](docs/ai/development/decision-log.md). Retain and consult existing ALDISBE/docs/AI_AGENT_CONTEXT.md and ALDISBE/docs/02-Development-Standards.md for backend changes until reconciliation is approved.
3. Select only relevant modules below. Consult [overview](docs/ai/01-application-overview.md), [architecture](docs/ai/02-architecture.md) and [database reference](docs/ai/04-database-reference.md) as needed. Do not load all archives, generated binaries, dependencies or uploaded evidence by default.
4. Inspect exact current source and confirmed deltas before patching. Trace FE page/client → API client → controller → application service → repository/storage → database → response → FE as relevant. Check callers, DTOs, permissions and consumers, not just imports.

| Task | Module |
|---|---|
| Login, JWT, session, OTP, permissions | [authentication-authorization](docs/ai/modules/authentication-authorization.md) |
| User, department, ISO category and standard | [master-data](docs/ai/modules/master-data.md) |
| Draft, planning, auditor/auditee | [audit-planning](docs/ai/modules/audit-planning.md) |
| Start/resume, checksheet, submission | [audit-execution](docs/ai/modules/audit-execution.md) |
| Finding category, PIC, due date | [audit-findings](docs/ai/modules/audit-findings.md) |
| Corrective action, cause, evidence | [audit-improvement](docs/ai/modules/audit-improvement.md) |
| Approve/return, closure, summary | [audit-review-closure](docs/ai/modules/audit-review-closure.md) |
| File validation, storage, retrieval | [attachment-management](docs/ai/modules/attachment-management.md) |
| Dashboard, calendar | [dashboard-calendar](docs/ai/modules/dashboard-calendar.md) |
| Activity recording and retrieval | [activity-log](docs/ai/modules/activity-log.md) |

## Evidence and approval gates
Current source/schema establish actual behavior; confirmed user requirements establish intended behavior. Existing ALDIS standards establish architecture constraints; JPM supplies adapted working rules. Report conflicts before changes. Historical chat is incomplete by accepted limitation. Distinguish facts, hypotheses and assumptions. Use SOURCE VERIFIED, APPROVED, IMPLEMENTED, TESTED, CLOSED, PROPOSED, CANCELLED, UNVERIFIED per workflow. Never equate a proposed patch with implementation or closure with deployment.

Feature changes: requirement → assessment (root cause, impact, dependency, risk) → numbered BR → user approval → planner reference/revision, stages and tests → user approval → implement one stage at a time → verification → user-confirmed CLOSED. Do not start next stage before previous completion. Continue requests authorize next stage of agreed scope only. Simple explanations do not require a planner. Debugging within approved scope requires root cause before patch; new BR/scope requires approval.

## Implementation rules
- Preserve six-project Clean Architecture, DI, interfaces, async, Repository Pattern, SRP/OCP. Business logic in Application, SQL/EF in repository, no business logic in UI/controller. No Dynamic Form Builder, unnecessary projects, circular dependencies or unrelated refactors. Individual business-specific forms. Unit of Work/CQRS are future ideas, not mandatory implemented patterns.
- Preserve actual naming, DTOs, ApiResponse<T>, HTTP semantics, TypeScript/C# types, server/client boundaries, existing UI and loading/error states. Inspect UiStandards, ModalPortal, PageBlockLoading, Select2Initializer and existing API/UI utilities before adding components. No redesign or framework replacement without approval.
- Preserve hybrid EF Core/stored-function access per repository, audit fields, soft delete via is_active where applicable, transaction boundaries and file/DB consistency. New stored functions through EF migrations with reversible Down; do not edit applied migrations. Preserve PostgreSQL 14 compatibility; verify version-specific SQL.
- Provide exact relative path, class/method, Add/Replace/Remove and unique code anchor, complete usable patch without invented identifiers or placeholders. No new code comments unless requested. If direct edits are authorized and available, report actual changes. Report all CREATE/MODIFY/DELETE files. One feature one branch, PR/review, ADR for architecture changes; do not push or deploy without authorization.
- No destructive SQL, production mutation, secret exposure or credential changes without explicit authorization. Never reproduce sensitive dump rows or configuration values. Do not start API just to verify compilation: startup can migrate DB. Review target DB before runtime tests. Do not silently fix risk register items outside scope.

## Domain guards (baseline behavior; verify exact source before changes)
- Keep persisted audit status distinct from display status and started_date. Draft/publish/edit/start rules and administrator planning permissions must remain intact.
- Preserve auditor/auditee membership, disjoint planning membership, active users, detail ownership, backend permission checks and PIC validation. UI visibility is not authorization.
- OK does not require improvement; OFI/NC_MINOR/NC_MAJOR do. Preserve completeness checks, canonical categories and Open/Closed submission transitions.
- Preserve improvement submission completeness, required fields and evidence; review APPROVE/RETURN, reviewer metadata and closure only when required findings approved. Summary Closed only. Do not bypass transitions.
- Preserve attachment validation, relative storage paths, new-file cleanup on failed DB save and old-file cleanup after success. Attachment authorization remains a risk to verify; do not treat it as proven secure. Docker persistent volume is a deployment requirement to verify.
- Preserve activity logging, actor attribution and authentication/password recovery contracts. Identity fallback, JWT validation, OTP expiry, CORS and startup migration are outstanding risk areas, not accepted security guarantees.

## Verification
For backend changes run `dotnet clean` and `dotnet build` from ALDISBE when environment permits; fix compilation errors within approved scope. For frontend changes run `npm run lint` and `npm run build` from ALDISFE as applicable. Automated testing confirmed by user but framework/commands unverified; discover actual tests, do not invent commands or results. Test affected BR, negative permission cases, invalid input, duplicates, state transitions, rollback, FE/BE contract and regression as relevant. Use isolated authorized test DB/storage. Report actual command/results and unrun tests with reasons and precise next verification. Do not claim build/test success without execution.

## Communication and continuity
Use concise Indonesian with exact technical identifiers. No unsolicited images, diagrams, UI prototypes, interactive checklists or repeated full code. Prefer targeted reads; correctness before token savings. Ask only for necessary unavailable files. Do not claim access to uninspected files or overwrite newer changes with baseline snippets. Disclose blockers, assumptions, unguided decisions and unverified items in final response.

After implementation/debug/validation provide cumulative concise checkpoint using the linked template: Application, Feature/Scope, Planner Reference/Revision, Baseline/Delta, Stage/Progress/Status, Changes, Approved BR/Decisions, Validation, Outstanding/Blockers, Next Action, Required Files. Update module docs for approved logic changes, database reference for migrations, architecture/ADR for architecture changes, decision log for durable decisions, current state for status and checkpoint for handoff. Update docs each sprint. If write access unavailable, provide exact updates. At closure provide commit message and relevant deployment notes; do not assert deployment. Documentation-only tasks must not mutate application source or database.

## Baseline maintenance
For new baseline record ID/date, source revision and schema version; compare actual source/schema with prior baseline and confirmed deltas; inspect affected consumers, reconcile approved decisions and update relevant docs. Keep unresolved gaps and superseded decisions traceable. Validate references and obtain user review before release. Never copy secrets or transaction data into knowledge base.
