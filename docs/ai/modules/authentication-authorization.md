# Authentication & Authorization

Baseline: ALDIS-BL-001 | Planner: ALDIS-AKB-001 Rev.01 | AKB v1.0.0 | Stage 07 static review completed

## Scope dan business rules

Login memvalidasi email/password dan menggunakan PasswordHasher serta JwtTokenService. Forgot password mengirim OTP melalui SMTP; verify-otp dan reset-password merupakan operasi terpisah. Reset/change password mensyaratkan minimal 8 karakter dan konfirmasi sama. Change password memeriksa password lama dan user aktif. HeaderCurrentUserService merupakan sumber identity backend; fallback `X-User-Id` dan query `?userId=` telah dinonaktifkan (`ALDIS-SESSION-001 Rev.01`, `BR-SES-01`). `JwtTokenService.ValidateToken` memvalidasi signature, `exp`, `iss`, dan `aud` (`BR-SES-02`). `GET /api/auth/me` memvalidasi sesi & status aktif user (`BR-SES-03`). Frontend (`auth.ts`, `client.ts`, `layout.tsx`) memeriksa keberadaan/expiry token, memanggil `getMeApi()`, tidak mengirim `X-User-Id`, serta melakukan auto-logout & redirect ke `/login` saat `401` (`BR-SES-04`–`06`). Jangan menganggap role UI sebagai enforcement backend.

## Technical flow

Frontend client → API client → controller → application service → repository/storage → database → response → frontend. Gunakan DTO dan signature aktual; jangan menambah kontrak berdasarkan nama endpoint saja.

## API endpoints

- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/verify-otp`
- `POST /api/auth/reset-password`
- `POST /api/auth/change-password`

## Source references (repository root)

### Frontend
- `ALDISFE/src/app/(auth)/forgot-password/ForgotPasswordClient.tsx`
- `ALDISFE/src/app/(auth)/forgot-password/page.tsx`
- `ALDISFE/src/app/(auth)/login/LoginClient.tsx`
- `ALDISFE/src/app/(auth)/login/page.tsx`
- `ALDISFE/src/lib/api/client.ts`
- `ALDISFE/src/lib/auth.ts`

### Backend
- `ALDISBE/src/Aldis.Api/Controllers/AuthController.cs`
- `ALDISBE/src/Aldis.Api/Security/HeaderCurrentUserService.cs`
- `ALDISBE/src/Aldis.Application/Interfaces/Repositories/IUserRepository.cs`
- `ALDISBE/src/Aldis.Application/Interfaces/Services/IPasswordHasher.cs`
- `ALDISBE/src/Aldis.Application/Services/AuthService.cs`
- `ALDISBE/src/Aldis.Application/Services/JwtTokenService.cs`
- `ALDISBE/src/Aldis.Application/Services/PasswordHasher.cs`
- `ALDISBE/src/Aldis.Contracts/Auth/AuthContracts.cs`
- `ALDISBE/src/Aldis.Infrastructure/Email/SmtpEmailService.cs`
- `ALDISBE/src/Aldis.Persistence/Repositories/UserRepository.cs`

## Database dependencies

`users`. Lihat [database reference](../04-database-reference.md).

## Regression scenarios (proposed, not executed)

- Login valid/invalid.
- user nonaktif.
- OTP salah/kedaluwarsa.
- password mismatch.
- perubahan password.
- akses tanpa token dan identity palsu.

## Change constraints

Ikuti [coding standards](../03-coding-standards.md), [workflow](../05-development-workflow.md) dan [critical constraints](../06-critical-constraints.md). Validasi permission di backend dan kompatibilitas FE/BE. Periksa source terbaru sebelum patch. Status: static source-derived; historical approval dan runtime test belum terverifikasi.
