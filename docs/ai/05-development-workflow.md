# Development workflow

> ALDIS-BL-001 | AKB v1.0.0 | Stage 07 static review completed | Static inspection only. Paths relative to repository root.

## Siklus wajib
| Stage | Output | Gate |
|---|---|---|
| Requirement | Scope, tujuan, batasan | User menjelaskan kebutuhan |
| Assessment | Source map, fakta/hipotesis, root cause, dependency, risiko | Gap penting diklarifikasi |
| Business Rule | BR bernomor, transition/edge cases | User menyetujui BR |
| Planner | Reference, revision, stage, file, validation | User menyetujui planner |
| Implementation | Patch minimal, lokasi presisi, satu stage | Stage sebelumnya selesai |
| Verification | Test scenario, hasil aktual, regression | User mengonfirmasi hasil |
| Closure | Checkpoint, commit message, deployment notes, docs update | User menyatakan CLOSED |
| Repeat | Requirement baru | Scope baru |

Jangan langsung implementasi sebelum BR dan planner disetujui. Jika requirement berubah, revisi BR/planner dan minta approval pada bagian terdampak. Jangan mengulang assessment yang sudah selesai tanpa alasan. Untuk pertanyaan sederhana/penjelasan kode, jawab langsung; workflow penuh berlaku untuk perubahan fitur.

## Evidence discipline
- SOURCE VERIFIED: path dan logic diperiksa pada baseline aktual.
- APPROVED: keputusan user terdokumentasi; tidak membuktikan kode sudah diterapkan.
- IMPLEMENTED: patch ada pada source atau dikonfirmasi user; sebut jenis evidence.
- TESTED: hasil test aktual tersedia; bedakan user confirmation dan test mandiri.
- CLOSED: user menyatakan selesai; tidak otomatis deployed.
- PROPOSED / CANCELLED / UNVERIFIED: jangan dianggap existing.

## Checkpoint setelah implementasi/debug/validation
```text
Application: ALDIS
Feature:
Planner Reference / Revision:
Active Baseline:
Stage / Progress:
Changes (path + method):
Approved BR / Technical Decisions:
Validation (actual evidence):
Outstanding / Blockers:
Next Action:
Required Files:
```
Checkpoint kumulatif ringkas, tanpa mengulang full code. Catat perubahan setelah BL001 sebagai incremental; minta file terbaru hanya jika diperlukan dan tidak tersedia. Jangan klaim akses atau pengujian yang tidak dilakukan.

## Definition of done
Scope terpenuhi, BR dipertahankan, regression diperiksa, user mengonfirmasi closure, commit/deployment notes diberikan sesuai kebutuhan, dokumentasi terkait diperbarui. Untuk docs project, jangan mengubah source/database. Hemat token: baca file relevan, hindari output visual atau prototype tanpa permintaan.

## Full-stack verification
Trace FE page/client -> API client -> controller -> service -> repository -> DB -> response -> FE. Review DTO compatibility and permission regression. Backend clean/build required by existing prompt; frontend lint/build scripts verified. Automated tests user confirmed but source/command unverified. Report not run where unavailable. Do not start API merely to verify compilation: startup can migrate database. Existing PR/review and ADR rules remain applicable. Historical Waterfall/Black Box references are provisional, not verified in this stage.
