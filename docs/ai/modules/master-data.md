# Master Data

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

CRUD melalui repository dan PostgreSQL functions. Delete menggunakan is_active=false, bukan hard delete. User membutuhkan employee ID, fullname, email; department membutuhkan code/name; category membutuhkan name; standard membutuhkan code/title. Pertahankan relasi department/user dan standard/category serta metadata audit. Jangan menyimpulkan semua endpoint memiliki authorization hanya dari menu UI. Pada UI kelola data user (`UserClient.tsx`), opsi dropdown dan validasi role dibatasi hanya `Administrator` dan `User` (`ALDIS-USR-ROLE-001 Rev.01`, `BR-USR-ROLE-01`/`BR-USR-ROLE-02`); validasi allowlist role di backend belum diterapkan. Berdasarkan `ALDIS-RBAC-001 Rev.01`: `GET` pada controller master data wajib login (`401`, masih diizinkan bagi `User` untuk filter/label `Dashboard`/`Audit`/`Findings`), sedangkan `POST`/`PUT`/`DELETE` wajib `Administrator` (`403`); menu/route `/user`, `/department`, `/category`, `/standard` hanya untuk `Administrator`.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `GET /api/department`
- `GET /api/department/{id:int}`
- `POST /api/department`
- `PUT /api/department/{id:int}`
- `DELETE /api/department/{id:int}`
- `GET /api/isocategory`
- `GET /api/isocategory/{id:int}`
- `POST /api/isocategory`
- `PUT /api/isocategory/{id:int}`
- `DELETE /api/isocategory/{id:int}`
- `GET /api/isostandard`
- `GET /api/isostandard/{id:int}`
- `POST /api/isostandard`
- `PUT /api/isostandard/{id:int}`
- `DELETE /api/isostandard/{id:int}`
- `GET /api/user`
- `GET /api/user/{id:int}`
- `POST /api/user`
- `PUT /api/user/{id:int}`
- `DELETE /api/user/{id:int}`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/category/categoryClient.tsx`
- `ALDISFE/src/app/(system)/category/page.tsx`
- `ALDISFE/src/app/(system)/department/DepartmentClient.tsx`
- `ALDISFE/src/app/(system)/department/page.tsx`
- `ALDISFE/src/app/(system)/standard/StandardClient.tsx`
- `ALDISFE/src/app/(system)/standard/page.tsx`
- `ALDISFE/src/app/(system)/user/UserClient.tsx`
- `ALDISFE/src/app/(system)/user/page.tsx`
- `ALDISFE/src/lib/api/categoryApi.ts`
- `ALDISFE/src/lib/api/departmentApi.ts`
- `ALDISFE/src/lib/api/standardApi.ts`
- `ALDISFE/src/lib/api/userApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/DepartmentController.cs`
- `ALDISBE/src/Aldis.Api/Controllers/IsoCategoryController.cs`
- `ALDISBE/src/Aldis.Api/Controllers/IsoStandardController.cs`
- `ALDISBE/src/Aldis.Api/Controllers/UserController.cs`
- `ALDISBE/src/Aldis.Application/Services/DepartmentService.cs`
- `ALDISBE/src/Aldis.Application/Services/IsoCategoryService.cs`
- `ALDISBE/src/Aldis.Application/Services/IsoStandardService.cs`
- `ALDISBE/src/Aldis.Application/Services/UserService.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/DepartmentRepository.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/IsoCategoryRepository.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/IsoStandardRepository.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/UserRepository.cs`

## Database dependencies

`users`, `departments`, `iso_categories`, `iso_standards`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- CRUD valid/invalid tiap master.
- duplikasi.
- FK invalid.
- soft delete.
- referensi master pada audit historis.
- akses role tidak berhak.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
