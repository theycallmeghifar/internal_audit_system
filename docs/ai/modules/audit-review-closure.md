# Audit Review & Closure

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

ReviewImprovementAsync menggunakan membership auditor, header Open. Semua detail menunggu review wajib memiliki keputusan; duplikasi/extra ditolak. improvementId harus sama dengan findingId. APPROVE menghasilkan Approved; RETURN menghasilkan Improvement Required. Header Closed ketika seluruh finding membutuhkan improvement disetujui. GetSummaryAsync hanya untuk Closed. Pertahankan reviewer/date dan decision metadata.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `POST /api/audit/{id:int}/improvement/review`
- `GET /api/audit/{id:int}/summary`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/audit/improvement/review/page.tsx`
- `ALDISFE/src/app/(system)/audit/improvement/review/reviewImprovementClient.tsx`
- `ALDISFE/src/app/(system)/audit/viewSummary/page.tsx`
- `ALDISFE/src/app/(system)/audit/viewSummary/viewSummaryClient.tsx`
- `ALDISFE/src/lib/api/auditApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/AuditController.cs`
- `ALDISBE/src/Aldis.Application/Services/AuditService.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditRequests.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditResponses.cs`
- `ALDISBE/src/Aldis.Domain/Constants/AuditConstants.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/AuditRepository.cs`

## Database dependencies

`audit_headers`, `audit_details`, `audit_detail_attachments`, `activity_logs`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Review nonauditor.
- invalid decision.
- missing/duplicate finding.
- mixed approve/return.
- semua approve.
- summary sebelum/sesudah closure.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
