# Audit Execution

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

Start, SaveChecksheet dan SubmitChecksheet menggunakan membership auditor. Header tetap Not Yet Started saat pengisian; started_date menandai mulai. Save parsial menghasilkan Not Answered/In Progress/Completed. Detail harus milik audit. Field wajib: objectiveEvidenceAndFinding, category, areaDepartmentProcess, referenceDocument; untuk finding tambah picId dan dueDate. PIC harus auditee. OK mengosongkan PIC/due date. Submit menolak checksheet belum lengkap; header Open jika ada finding, Closed jika tidak.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `GET /api/audit/{id:int}`
- `POST /api/audit/{id:int}/start`
- `PUT /api/audit/{id:int}/checksheet`
- `POST /api/audit/{id:int}/checksheet/submit`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(system)/audit/auditClient.tsx`
- `ALDISFE/src/app/(system)/audit/fill/filAuditClient.tsx`
- `ALDISFE/src/app/(system)/audit/fill/page.tsx`
- `ALDISFE/src/lib/api/auditApi.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/AuditController.cs`
- `ALDISBE/src/Aldis.Application/Services/AuditService.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditRequests.cs`
- `ALDISBE/src/Aldis.Contracts/Audits/AuditResponses.cs`
- `ALDISBE/src/Aldis.Domain/Constants/AuditConstants.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/AuditRepository.cs`

## Database dependencies

`audit_headers`, `audit_details`, `audit_auditors`, `audit_auditees`, `activity_logs`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Start/resume.
- save parsial.
- detail lintas audit.
- PIC bukan auditee.
- OK menghapus PIC/due date.
- submit tidak lengkap.
- submit ulang.
- hasil Open/Closed.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
