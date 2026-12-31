# Activity Log

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

ActivityLogService menyediakan GetActivityLogsAsync dan CreateActivityLogAsync; activity description wajib. Repository menggunakan sp_get_activity_logs dan sp_create_activity_log. AuditService.AddLog menambahkan ActivityLogEntity dengan user ID, activity dipotong 255 karakter, timestamp dan fullname. Audit mutation dan log menggunakan SaveChangesAsync yang sama. Jangan menganggap semua log immutable atau seluruh perubahan tercatat tanpa verifikasi. Berdasarkan `ALDIS-RBAC-001 Rev.01` (`BR-RBAC-05`), endpoint `ActivityLogController` wajib login (`401`) dan dapat diakses oleh `Administrator` maupun `User`.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `GET /api/activitylog`
- `POST /api/activitylog`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/log/logClient.tsx`
- `ALDISFE/src/app/(system)/log/page.tsx`
- `ALDISFE/src/lib/api/activityLogApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/ActivityLogController.cs`
- `ALDISBE/src/Aldis.Application/Services/ActivityLogService.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/ActivityLogRepository.cs`

## Database dependencies

`activity_logs`, `users`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Create log kosong/valid.
- filter retrieval.
- audit mutation dan log.
- rollback.
- identity attribution.
- akses tidak berhak.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
