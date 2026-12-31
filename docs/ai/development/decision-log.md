# Decision log — ALDIS

Baseline ALDIS-BL-001 | Initial register 2026-12-31. Documentation IDs are not original application BR IDs. Historical approval, source evidence and test evidence are separate.

| ID | Decision / rationale | Evidence status |
|---|---|---|
| ALD-ADR-001 | Clean Architecture; preserve existing project boundaries | Existing formal ADR, ALDISBE/docs/ADR/ADR-001-Solution-Architecture.md |
| ALD-ADR-002 | No Dynamic Form Builder | Existing AI_AGENT_CONTEXT.md standard |
| ALD-ADR-003 | Individual business-specific forms | Existing standard |
| ALD-ADR-004 | Repository pattern, DI, interfaces; business logic in Application | Existing development standards |
| ALD-ADR-005 | Stored functions through EF migrations with rollback; SQL in repository | Existing development standards |
| ALD-ADR-006 | Preserve hybrid EF Core / PostgreSQL function access | Source-derived, see database reference |
| ALD-ADR-007 | Next.js App Router | Source-derived |
| ALD-ADR-008 | Preserve FE/BE DTO and ApiResponse contract compatibility | Source-derived / development guard |
| ALD-ADR-009 | Ubuntu VPS and Docker deployment target | User confirmed; not deployed |
| ALD-ADR-010 | Automated testing | User confirmed; framework/results unverified |
| ALD-ADR-011 | Root AGENTS.md and shared docs/ai for both projects | Proposed placement, root workspace user confirmed |
| ALD-ADR-012 | JPM-style approval gates, staged implementation, concise checkpoint | Adopted documentation approach; eight references approved by user |
| ALD-ADR-013 | PostgreSQL 14.0.0 target | User confirmed; dump compatibility untested |
| ALD-ADR-014 | Documentation-only AKB; retain existing docs pending final review | Project scope |
| ALD-ADR-015 | Proceed with partial historical knowledge, label gaps | User approved eight-reference approach |
| ALD-ADR-016 | Unit of Work and CQRS remain future plans, not implemented assumptions | Existing documentation reconciliation |
| ALD-ADR-017 | Applied migrations immutable; new migration for changes | Development safety guard |

## Business rule index (source-derived draft, not new approval)
| ID | Rule / reference |
|---|---|
| ALD-BR-001–003 | Audit header/detail; multiple auditors and auditees. [Planning](../modules/audit-planning.md) |
| ALD-BR-004–007 | Draft, finalize to Not Yet Started, edit before start, no ordinary reversal to Draft. [Planning](../modules/audit-planning.md) |
| ALD-BR-008 | New detail Not Answered. [Execution](../modules/audit-execution.md) |
| ALD-BR-009–012 | Canonical finding categories, normalization, OFI/NC require improvement, OK does not. [Findings](../modules/audit-findings.md) |
| ALD-BR-013–014 | Submission opens audit with findings, closes without findings. [Execution](../modules/audit-execution.md) |
| ALD-BR-015 | Improvement submission enters Improvement Review. [Improvement](../modules/audit-improvement.md) |
| ALD-BR-016–020 | APPROVE/RETURN, Approved/Improvement Required, close when all required findings approved, summary Closed only. [Review](../modules/audit-review-closure.md) |

Historical chat references to Draft filtering, start/resume, Waterfall and Black Box Testing remain partial and unverified as formal approvals. Check exact source and current requirement before changes. Do not treat risk observations as accepted security design.

## Append a decision
Record ID, date, feature/planner revision, original BR IDs, requirement, selected option, rationale, alternatives, approval evidence, affected paths/tables, verification and status. Retain superseded entries with links. Use SOURCE VERIFIED, APPROVED, IMPLEMENTED, TESTED, CLOSED, PROPOSED, CANCELLED, UNVERIFIED as defined in [workflow](../05-development-workflow.md). Never fabricate approvals, dates, tests or hashes. See [current state](current-state.md).
