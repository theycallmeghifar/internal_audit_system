# Attachment Management

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

AuditService membatasi 1–3 file per finding, maksimal 5 MiB per file, extension pdf/jpg/jpeg/png/webp/gif dan MIME yang sesuai. LocalFileStorage membuat nama GUID dan path relatif audits/{auditId}/{detailId}; ResolveSafePath membatasi root. Metadata menyimpan nama, path, size, type. GetAttachmentAsync membuka stream berdasarkan ID; tidak terlihat pemeriksaan current user pada method tersebut: catat risiko authorization, jangan klaim aman. Docker perlu persistent volume; konfigurasi belum terverifikasi.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `POST /api/audit/{id:int}/improvement`
- `GET /api/audit/attachments/{attachmentId:int}`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/audit/improvement/fill/filImprovementClient.tsx`
- `ALDISFE/src/app/(system)/audit/improvement/fill/page.tsx`
- `ALDISFE/src/app/(system)/audit/improvement/review/page.tsx`
- `ALDISFE/src/app/(system)/audit/improvement/review/reviewImprovementClient.tsx`
- `ALDISFE/src/app/(system)/audit/viewSummary/page.tsx`
- `ALDISFE/src/app/(system)/audit/viewSummary/viewSummaryClient.tsx`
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

`audit_detail_attachments`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Batas jumlah/ukuran.
- extension/MIME mismatch.
- file hilang.
- traversal.
- akses attachment tanpa izin.
- cleanup saat gagal.
- persistensi volume.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
