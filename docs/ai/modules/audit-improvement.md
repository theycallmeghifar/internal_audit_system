# Audit Improvement

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

SubmitImprovementAsync hanya auditee audit, header Open. Semua detail Improvement Required wajib dikirim tepat sekali; detail lain ditolak. CompletionDate, causeAnalysis, correctiveAction dan 1–3 file per finding wajib. Multipart form findings diparsing controller; auditId harus sesuai URL. Submit mengubah status menjadi Improvement Review, membersihkan review metadata, mengganti attachment lama. File baru dibersihkan bila save gagal; file lama dibersihkan setelah save berhasil.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `GET /api/audit/{id:int}`
- `POST /api/audit/{id:int}/improvement`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/audit/improvement/fill/filImprovementClient.tsx`
- `ALDISFE/src/app/(system)/audit/improvement/fill/page.tsx`
- `ALDISFE/src/lib/api/auditApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/AuditController.cs`
- `ALDISBE/src/Aldis.Application/Interfaces/Services/IFileStorage.cs`
- `ALDISBE/src/Aldis.Application/Services/AuditService.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditRequests.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditResponses.cs`
- `ALDISBE/src/Aldis.Contracts/Common/FileUploadItem.cs`
- `ALDISBE/src/Aldis.Domain/Constants/AuditConstants.cs`
- `ALDISBE/src/Aldis.Infrastructure/Storage/LocalFileStorage.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/AuditRepository.cs`

## Database dependencies

`audit_headers`, `audit_details`, `audit_detail_attachments`, `activity_logs`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Auditee vs nonmember.
- missing/duplicate/extra finding.
- field kosong.
- file invalid.
- kegagalan DB/storage.
- resubmit setelah RETURN.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
