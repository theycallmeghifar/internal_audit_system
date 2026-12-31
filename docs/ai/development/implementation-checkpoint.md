# Implementation checkpoint and handoff

## Latest checkpoint — application change
- Application: ALDIS
- Feature / Scope: RBAC menu, route & master data/activity log (`Administrator` vs `User`)
- Planner Reference / Revision: ALDIS-RBAC-001 Rev.01
- Active Baseline / Confirmed Delta: ALDIS-BL-001 + `ALDIS-USR-ROLE-001` + `ALDIS-SESSION-001` + delta RBAC FE/BE
- Stage / Progress / Status: Stage 01–03 selesai (3/3) | `IMPLEMENTED` (menunggu restart `Aldis.Api`, uji runtime, dan konfirmasi CLOSED)
- Changes (path + class/method + Add/Replace/Remove + anchor):
  - `CREATE` `ALDISBE/src/Aldis.Api/Security/ControllerAuthExtensions.cs`: `EnsureAuthenticatedAsync` (`401`) & `EnsureAdministratorAsync` (`401`/`403`).
  - `MODIFY` `UserController.cs`, `DepartmentController.cs`, `IsoCategoryController.cs`, `IsoStandardController.cs`: `GET` wajib login (`401`); `POST`/`PUT`/`DELETE` wajib `Administrator` (`403`).
  - `MODIFY` `ActivityLogController.cs`: `GET` & `POST` wajib login (`401`).
  - `MODIFY` `ALDISFE/src/lib/auth.ts`: `Add` `ADMIN_ONLY_ROUTES`, `isAdministrator`, `isAdminOnlyRoute`.
  - `MODIFY` `ALDISFE/src/components/layouts/Sidebar.tsx`: sembunyikan `User Setting` & `Master Data` untuk non-`Administrator`.
  - `MODIFY` `ALDISFE/src/app/(system)/layout.tsx`: redirect non-`Administrator` dari `ADMIN_ONLY_ROUTES` ke `/dashboard`.
- Approved BR / Technical Decisions (IDs): `BR-RBAC-01` s.d. `BR-RBAC-05`. `GET` master data tetap dibuka untuk user login karena filter/label di `Dashboard`, `Audit`, dan `Findings`.
- Validation (command/scenario + actual result + evidence source):
  - `ALDISBE`: 5/6 project berhasil compile; `Aldis.Api` 0 error kompilasi namun copy DLL gagal (`MSB3027`/`MSB3021`) karena proses API lama sedang berjalan.
  - `ALDISFE`: `npm run build` exit code 0 (20/20 static pages).
  - Uji runtime & automated test: belum dijalankan.
- Outstanding / Blockers / Unverified assumptions:
  - Restart `Aldis.Api` diperlukan agar perubahan `ALDIS-SESSION-001` dan `ALDIS-RBAC-001` aktif.
  - Aturan hak akses detail di menu **Audit** (Tahap 2: larangan Start Audit, Fill Improvement, Review Improvement bagi `Administrator`, dan akses penugasan bagi `User`) menunggu penjelasan user.
- Next Action: restart `Aldis.Api`, uji runtime `Administrator` & `User`, konfirmasi CLOSED, lalu lanjut assessment Tahap 2 (hak akses detail menu Audit).
- Required Files: none.

## Previous checkpoint — application change
- Application: ALDIS
- Feature / Scope: Session user login hardening (BE JWT validation, nonaktifkan fallback X-User-Id, GET /api/auth/me, FE session guard & 401 redirect)
- Planner Reference / Revision: ALDIS-SESSION-001 Rev.01
- Active Baseline / Confirmed Delta: ALDIS-BL-001 + delta `ALDIS-USR-ROLE-001` + delta session FE/BE
- Stage / Progress / Status: Stage 01–03 selesai (3/3) | `IMPLEMENTED` (menunggu uji runtime & konfirmasi CLOSED oleh user)
- Changes (path + class/method + Add/Replace/Remove + anchor):
  - `MODIFY` `ALDISBE/src/Aldis.Application/Services/JwtTokenService.cs`: `ValidateToken` mewajibkan `exp`, serta memvalidasi `iss` & `aud`.
  - `MODIFY` `ALDISBE/src/Aldis.Api/Security/HeaderCurrentUserService.cs`: `UserId` menghapus fallback `X-User-Id` dan query `?userId=`.
  - `MODIFY` `ALDISBE/src/Aldis.Application/Interfaces/Services/IAuthService.cs` & `AuthService.cs`: `Add` `GetCurrentUserAsync`.
  - `MODIFY` `ALDISBE/src/Aldis.Api/Controllers/AuthController.cs`: `Add` `[HttpGet("me")]`.
  - `MODIFY` `ALDISFE/src/lib/auth.ts`: `Add` `isTokenExpired`, `getMeApi`; hapus header `X-User-Id` & tangani `401` di `changePasswordApi`.
  - `MODIFY` `ALDISFE/src/lib/api/client.ts`: hapus header `X-User-Id` di `getHeaders`; tangani `401` (clear session & redirect `/login`) di `parseApiResponse`.
  - `MODIFY` `ALDISFE/src/app/(system)/layout.tsx`: guard memeriksa token, `user.id`, `!isTokenExpired(token)`, dan verifikasi `getMeApi()`.
- Approved BR / Technical Decisions (IDs): `BR-SES-01` s.d. `BR-SES-06` (APPROVED & IMPLEMENTED). Expiry token tetap 7 hari (`Jwt:ExpiryDays`).
- Validation (command/scenario + actual result + evidence source):
  - `ALDISBE`: `dotnet build --no-restore --disable-build-servers -m:1` — 5/6 project berhasil build (0 error kompilasi); `Aldis.Api` gagal copy DLL (`MSB3027`/`MSB3021`) karena proses API sedang berjalan.
  - `ALDISFE`: `npm run build` — exit code 0 (`Compiled successfully`, `Finished TypeScript`, 20/20 static pages).
  - Uji runtime & automated test: belum dijalankan.
- Outstanding / Blockers / Unverified assumptions:
  - Restart proses `Aldis.Api` diperlukan agar build `Aldis.Api` selesai dan endpoint `GET /api/auth/me` aktif.
  - Fallback secret JWT hardcoded (K02) dan CORS (K03) tetap di luar scope `ALDIS-SESSION-001`.
  - Belum diuji manual di browser: login valid, reload `/dashboard`, token expired/rusak, user dinonaktifkan, request tanpa token / `X-User-Id` palsu.
- Next Action: user restart `Aldis.Api`, lakukan uji runtime session, dan konfirmasi `CLOSED` sebelum lanjut ke implementasi hak akses `Administrator` vs `User`.
- Required Files: none.

## Previous checkpoint — application change
- Application: ALDIS
- Feature / Scope: Dropdown & validasi Role pada kelola data user (FE hanya `Administrator` dan `User`)
- Planner Reference / Revision: ALDIS-USR-ROLE-001 Rev.01
- Active Baseline / Confirmed Delta: ALDIS-BL-001 + delta FE `UserClient.tsx`
- Stage / Progress / Status: Stage 01–02 selesai (2/2) | `CLOSED` (dikonfirmasi user: langsung closed setelah modifikasi)
- Changes (path + class/method + Add/Replace/Remove + anchor):
  - `MODIFY` `ALDISFE/src/app/(system)/user/UserClient.tsx`:
    - `Replace` allowlist di `getUserFormError` (baris 86): `["Administrator", "Auditor", "Auditee", "User"]` → `["Administrator", "User"]`.
    - `Remove` `<option value="Auditor">Auditor</option>` dan `<option value="Auditee">Auditee</option>` pada `<select id="role">` (baris 691–692 sebelumnya).
- Approved BR / Technical Decisions (IDs): `BR-USR-ROLE-01`, `BR-USR-ROLE-02` (APPROVED & IMPLEMENTED). `BR-USR-ROLE-03` (validasi allowlist role di backend `UserService`) belum diterapkan (di luar scope minimal FE).
- Validation (command/scenario + actual result + evidence source):
  - `ALDISFE`: `npm run lint` → exit code 1 akibat error pre-existing (8869 problems: 1078 errors, 7791 warnings, termasuk `public/assets/js/` dan `react-hooks/set-state-in-effect` pada `UserClient.tsx:132`, `ModalPortal.tsx:20`, `Navbar.tsx:26`); tidak ada error dari baris yang diubah.
  - `ALDISFE`: `npm run build` → exit code 0 (`Compiled successfully`, `Finished TypeScript`, 20/20 static pages termasuk `/user`).
  - Manual/runtime UI test & automated test: belum dijalankan.
- Outstanding / Blockers / Unverified assumptions:
  - Validasi allowlist role di backend (`UserService.CreateUserAsync`/`UpdateUserAsync`) belum ada; API langsung masih menerima nilai role lain.
  - Uji manual Add/Edit User di browser belum dilakukan.
- Next Action: opsional — uji manual menu `/user` di browser dan/atau buat requirement terpisah bila validasi backend (`BR-USR-ROLE-03`) diperlukan.
- Required Files: none.

## Previous checkpoint — documentation project
- Application: ALDIS
- Feature: AI Agent Knowledge Base
- Planner: ALDIS-AKB-001 Rev.01
- Active baseline: ALDIS-BL-001, 2026-12-31; no confirmed application delta.
- Stage: 08 — Final Packaging; completed, pending user acceptance.
- Progress: 9/9 stages (100%); 20/20 documents packaged.
- Changes: consolidated Stage 03–06; refreshed current state, checkpoint and draft labels; corrected regression punctuation; finalized release metadata and handoff.
- Decisions: preserve architecture and existing BR; historical limitations accepted; no application changes.
- Validation: Stage 07 recorded 81 internal link occurrences, 148 explicit source-file references, 46 documented route occurrences matched to 39 controller routes; database inventory 11 tables, 18 indexes, 27 functions, 24 named constraints represented. Audit constants and selected lifecycle conditions checked. Static inventory checks are not exhaustive semantic verification.
- Outstanding: user acceptance and installation; runtime/build/test/agent compliance not performed; knowledge gaps in current state.
- Next action: user review and installation at repository root; after acceptance, begin next approved application requirement.
- Required files: none for acceptance; final package ALDIS_AI_Agent_Knowledge_Base_v1.0.0_BL001.zip.

## Reusable checkpoint template
```text
Application: ALDIS
Feature / Scope:
Planner Reference / Revision:
Active Baseline / Confirmed Delta:
Stage / Progress / Status:
Changes (path + class/method + Add/Replace/Remove + anchor):
Approved BR / Technical Decisions (IDs):
Validation (command/scenario + actual result + evidence source):
Outstanding / Blockers / Unverified assumptions:
Next Action (one concrete stage):
Required Files (only unavailable and necessary):
```

## Handoff procedure
1. Read root AGENTS.md when available, current-state.md, this checkpoint and relevant module documents. Avoid unrelated modules.
2. Confirm active baseline and newer patches. Reopen exact current FE/BE source before patching; do not revert post-baseline changes.
3. Resume next unfinished stage, preserve approved BR/planner revision. Seek approval for new scope, conflicting decisions or required gates.
4. Trace FE client → API → controller → service → repository → DB → response → FE as relevant. Give exact changes and validation steps. Distinguish proposed, applied, source verified, user tested and deployed.
5. Update checkpoint after implementation, debugging or validation; keep cumulative and concise, no full code repetition. Update decision log for durable decisions and current state for status changes.
6. Verify backend clean/build and frontend lint/build as relevant; run actual automated tests only when framework/command known. Do not start API just to verify compilation (startup migration risk). Report unavailable tests honestly.
7. Close application work only after user confirmation; provide commit message and relevant deployment notes. Do not claim production access or successful tests without evidence.

## New-chat starter
```text
Continue ALDIS using repository root AGENTS.md and docs/ai/development/implementation-checkpoint.md. Read current-state.md and only relevant module docs and current source. Preserve approved BR and planner revision. Resume Next Action without repeating completed assessment unless evidence changed. Identify missing files only when necessary. End with an updated checkpoint.
```

If files are unavailable, request the smallest necessary source or checkpoint, not the entire repository. If checkpoint conflicts with source, report discrepancy before implementation. See [workflow](../05-development-workflow.md), [decision log](decision-log.md), [current state](current-state.md).
