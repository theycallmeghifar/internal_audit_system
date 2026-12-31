# Application overview

> ALDIS-BL-001 | AKB v1.0.0 | Stage 07 static review completed | Static inspection only. Paths relative to repository root.

## Identity
Internal Audit System (ALDIS), application 1.0.0, baseline 2026-12-31, development. Single repository `internal_audit_system`, with `ALDISBE/` and `ALDISFE/`. Baseline Git Main, commit 95cb66f16800f8dc3d8b6c31b772e7c80097465e (metadata only, not verified against Git).
## Stack
Next.js 16.2.7 App Router, React/React DOM 19.2.4, TypeScript 5.9.3 (metadata), Node 24.16.0 (user confirmed), npm 11.7.0. FE package version 0.1.0 is distinct from application version. Backend target net9.0, SDK 10.0.404 (metadata), EF Core 9.0.1, Npgsql EF provider 9.0.4. PostgreSQL target 14.0.0 (user confirmed); dump generated from 17.6, compatibility untested. Ubuntu VPS/Docker planned, not deployed or verified. Automated testing user confirmed; test source/framework not established.
## Scope
Internal audit planning, execution/checksheet, finding, improvement, review and closure; master data user, department, ISO category and standard; dashboard, calendar, activity log, authentication, password recovery and attachments. Not a dynamic form builder.
## Lifecycle vocabulary
Source: `ALDISBE/src/Aldis.Domain/Constants/AuditConstants.cs`. Header: Draft, Not Yet Started, Open, Closed. Detail: Not Answered, In Progress, Completed, Improvement Required, Improvement Review, Approved. Finding: OK, OFI, NC_MINOR, NC_MAJOR; latter three require improvement. Review: APPROVE, RETURN. Administrator is a named role constant. Do not equate header and detail status or infer permissions from labels. Verify transitions in AuditService before changing.
## Evidence
Source archives and SQL are baseline snapshots; historical Next JS chat only partially available per earlier discussion, not independently recovered in this stage. Existing docs are standards, not proof of implementation. No runtime, build or automated test performed. See [architecture](02-architecture.md), [database](04-database-reference.md), [workflow](05-development-workflow.md), [constraints](06-critical-constraints.md).
