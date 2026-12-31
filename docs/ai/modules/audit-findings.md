# Audit Findings

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

GetFindingsAsync menyediakan query finding. Category canonical OK, OFI, NC_MINOR, NC_MAJOR; tiga terakhir membutuhkan improvement. Normalisasi category dilakukan backend. Filter periode yyyy-MM; jangan menyamakan finding status dengan header status. PIC/due date merupakan atribut detail, bukan header. Perubahan filter harus konsisten dengan audit lifecycle.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `GET /api/audit/findings`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/finding/findingClient.tsx`
- `ALDISFE/src/app/(system)/finding/page.tsx`
- `ALDISFE/src/lib/api/auditApi.ts`
- `ALDISFE/src/lib/api/departmentApi.ts`
- `ALDISFE/src/lib/api/standardApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/AuditController.cs`
- `ALDISBE/src/Aldis.Application/Services/AuditService.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditRequests.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditResponses.cs`
- `ALDISBE/src/Aldis.Domain/Constants/AuditConstants.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/AuditRepository.cs`

## Database dependencies

`audit_headers`, `audit_details`, `users`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Filter periode valid/invalid.
- category/status.
- department/standard.
- finding setelah return/approve.
- audit tanpa finding.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
