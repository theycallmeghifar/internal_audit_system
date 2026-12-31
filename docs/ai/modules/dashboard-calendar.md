# Dashboard & Calendar

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

Dashboard menggunakan getAuditsApi dan master-data API; calendar menggunakan getAuditsApi. Tidak ada controller khusus dashboard/calendar. Pertahankan filter dan mapping status yang digunakan halaman. Jangan membuat tabel agregat atau endpoint baru tanpa assessment. Perubahan kontrak list audit berdampak pada kedua halaman.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `GET /api/audit`
- `GET /api/department`
- `GET /api/isocategory`
- `GET /api/isostandard`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/calendar/calendarClient.tsx`
- `ALDISFE/src/app/(system)/calendar/page.tsx`
- `ALDISFE/src/app/(system)/dashboard/DashboardClient.tsx`
- `ALDISFE/src/app/(system)/dashboard/page.tsx`
- `ALDISFE/src/lib/api/auditApi.ts`
- `ALDISFE/src/lib/api/categoryApi.ts`
- `ALDISFE/src/lib/api/departmentApi.ts`
- `ALDISFE/src/lib/api/standardApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/AuditController.cs`
- `ALDISBE/src/Aldis.Api/Controllers/DepartmentController.cs`
- `ALDISBE/src/Aldis.Api/Controllers/IsoCategoryController.cs`
- `ALDISBE/src/Aldis.Api/Controllers/IsoStandardController.cs`
- `ALDISBE/src/Aldis.Application/Services/AuditService.cs`
- `ALDISBE/src/Aldis.Application/Services/DepartmentService.cs`
- `ALDISBE/src/Aldis.Application/Services/IsoCategoryService.cs`
- `ALDISBE/src/Aldis.Application/Services/IsoStandardService.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditRequests.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditResponses.cs`
- `ALDISBE/src/Aldis.Domain/Constants/AuditConstants.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/AuditRepository.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/DepartmentRepository.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/IsoCategoryRepository.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/IsoStandardRepository.cs`

## Database dependencies

`audit_headers`, `departments`, `iso_categories`, `iso_standards`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Data kosong.
- filter periode.
- Draft visibility.
- tanggal lintas bulan.
- status Open/Closed.
- kegagalan API.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
