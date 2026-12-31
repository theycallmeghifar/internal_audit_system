# Current state — ALDIS

Snapshot: 2026-12-31 | ALDIS-BL-001 | Development; not a deployment certificate.

## Baseline and evidence
- Application 1.0.0; Main, recorded commit `95cb66f16800f8dc3d8b6c31b772e7c80097465e` (metadata only).
- Source: Project_Frontend_Source_Code_BL001.zip and Project_Backend_Source_Code_BL001.zip; schema: ALDIS_Database_Schema_BL001.sql; metadata: ALDIS_Baseline_BL001.txt.
- Single root internal_audit_system with ALDISFE and ALDISBE. Node 24.16.0 and PostgreSQL target 14.0.0 confirmed by user; dump 17.6. Next 16.2.7, net9.0, SDK 10.0.404. Ubuntu VPS/Docker planned, not verified deployed.
- Automated testing confirmed by user; framework, files, commands and results unverified. Historical Next JS chat partial; no blanket approval or closure claims. No post-BL001 application delta confirmed.

## Active work
- `ALDIS-RBAC-001 Rev.01` — hak akses menu, route & master data/activity log (`Administrator` vs `User`): **IMPLEMENTED** (menunggu restart `Aldis.Api`, uji runtime, dan konfirmasi CLOSED).
- `ALDIS-SESSION-001 Rev.01` — session user login hardening (BE JWT validation + nonaktifkan fallback `X-User-Id` + `GET /api/auth/me`, FE guard + `401` redirect): **IMPLEMENTED** (menunggu restart `Aldis.Api`, uji runtime, dan konfirmasi CLOSED oleh user).
- `ALDIS-USR-ROLE-001 Rev.01` — pembatasan dropdown dan validasi role kelola data user (`Administrator`, `User`) di FE (`ALDISFE/src/app/(system)/user/UserClient.tsx`): **CLOSED** (dikonfirmasi user; `npm run build` lulus, lint gagal karena error pre-existing, uji runtime belum dijalankan).
- `ALDIS-AKB-001 Rev.01` — documentation only. Stages 00–08 completed (02 with accepted historical limitation). All 20 documents consolidated, statically cross-checked and packaged as AKB v1.0.0. Pending user acceptance and installation.

## Feature state
| Domain | Evidence status | Next verification when relevant |
|---|---|---|
| Authentication / password recovery | Baseline implementation documented; runtime unverified | Identity fallback, OTP expiry, active user checks |
| Master data | Baseline implementation documented | CRUD, soft delete, reference integrity |
| Audit planning | Baseline implementation documented; partial historical context | Draft/finalize, edit permission, auditor/auditee membership |
| Audit execution / findings | Baseline implementation documented | Start/resume, completeness, category transitions |
| Improvement / review / closure | Baseline implementation documented | Submission, return/approve, final closure |
| Attachments | Baseline implementation documented | Access control, file/DB consistency, persistence |
| Dashboard / calendar | Baseline implementation documented | Filters, dates, status mapping |
| Activity log | Baseline implementation documented | Attribution, recording and retrieval |

See module documents in `docs/ai/modules/`. These statuses do not imply TESTED, CLOSED or deployed.

## Outstanding risk and knowledge register
| ID | Open issue | Next action (not authorized patch) |
|---|---|---|
| K01 | Header/query identity fallback and custom JWT validation | Review request pipeline and spoofing regression before production |
| K02 | Sensitive configuration / hardcoded fallback; dump contains sensitive data | Sanitize future exports, review and rotate active exposed credentials with authorization |
| K03 | Permissive CORS | Define production origin policy |
| K04 | Automatic startup migration and exception handling | Review startup failure policy; avoid dotnet run against unintended DB |
| K05 | OTP expiry fallback | Verify timezone and expiry security |
| K06 | Attachment retrieval authorization | Trace controller/service/storage and test unauthorized access |
| K07 | Ubuntu/Docker deployment, persistent attachment volume, Windows path | Verify deployment files and persistence before release |
| K08 | PostgreSQL 14 target vs 17.6 dump | Test compatibility on isolated target |
| K09 | Automated test source and framework unavailable in baseline inventory | Identify actual test project and commands |
| K10 | Historical requirements, approvals, tests incomplete | Reconcile only when evidence available; user accepted limitation for AKB |
| K11 | Existing docs drift, app/package version distinction | Retain legacy docs until final reconciliation and approval |

Risk observations are static, not exploit-tested. See [critical constraints](../06-critical-constraints.md). Do not fix without separate approval.

## Maintenance
Update feature status, evidence, baseline/delta, outstanding and next action after each approved change. Record durable decisions in [decision log](decision-log.md) and handoff in [checkpoint](implementation-checkpoint.md). Follow [workflow](../05-development-workflow.md). Never erase historical status or silently convert a proposal into approval.
