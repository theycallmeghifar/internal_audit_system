# Audit Planning

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

CreateAuditAsync dan UpdateAuditAsync hanya administrator. Draft atau Not Yet Started; published tidak dapat kembali Draft. Edit hanya draft atau audit belum dimulai. Title wajib maksimal 255 karakter; publish membutuhkan standard, department, date, auditor, auditee dan question. Auditor/auditee tidak boleh overlap; user harus aktif. Standard reference maksimal 255 karakter. Draft memiliki validasi lebih longgar. Draft filter khusus administrator. Jangan menyamakan status tampilan dengan status persisten.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `GET /api/audit`
- `GET /api/audit/{id:int}`
- `POST /api/audit`
- `PUT /api/audit/{id:int}`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/audit/auditClient.tsx`
- `ALDISFE/src/app/(system)/audit/create/CreateAuditClient.tsx`
- `ALDISFE/src/app/(system)/audit/create/page.tsx`
- `ALDISFE/src/lib/api/auditApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/AuditController.cs`
- `ALDISBE/src/Aldis.Application/Services/AuditService.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditRequests.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditResponses.cs`
- `ALDISBE/src/Aldis.Domain/Constants/AuditConstants.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/AuditRepository.cs`

## Database dependencies

`audit_headers`, `audit_details`, `audit_auditors`, `audit_auditees`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Draft minimal.
- publish lengkap.
- overlap anggota.
- user nonaktif.
- edit setelah start.
- revert draft.
- draft visibility.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
