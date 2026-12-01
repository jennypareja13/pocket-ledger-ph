# PocketVault roadmap and implementation status

Last reconciled: 2026-12-01  
Verified main baseline for this update: `bf7c29bcd26602d29d536022ce865161e4edf7d5`

This document distinguishes merged repository code from database operations, owner-only configuration, and deployment state. The owner's Master Brief remains the authority for product decisions.

## Recently completed implementation

The following changes are merged to `main`:

- BNPL reminder engine and unit tests (PR #8). The engine is not proof of operating-system or push notification delivery.
- BNPL even-split remainder handling (PR #9).
- Light as the default theme (PR #10).
- Lend and repayment dialog flow (PR #12).
- Reimbursement functionality removal (PR #13).
- BNPL purchase details in payment history (PR #24).
- BNPL in-app reminder panels (PR #25).
- Database grant and public default-privilege hardening (PR #26). Applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries: anon has no access to `ledger_records` or `feedback`, authenticated keeps SELECT/INSERT/UPDATE/DELETE on `ledger_records` and SELECT/INSERT on `feedback`, RLS and policies unchanged, `push_record` unchanged, and default privileges revoked for anon on future tables and sequences created by postgres in public. PR #26 did not change RLS policies, FORCE RLS, `push_record`, or function default privileges. See `docs/security/pr-a-database-hardening.md`.
- Offline app shell and service worker support (PR #27). Opt-in only; default OFF.
- Privacy consent gate, privacy notice, and password reset flow (PR #28); privacy notice updated to `2026-11-v2` in PR #30. The route includes an eight-character client-side password minimum; the corresponding Lovable Cloud auth settings remain owner-only and are not confirmed by the repo.
- Repository hygiene (PR #29): weekly Dependabot updates, Bun pinned to 1.4.5, and a non-blocking dependency audit.
- Small security hardening (PR #30): privacy notice v2, chart CSS ID/key/color allowlisting, and targeted redaction of sensitive error text before logging or Lovable telemetry.
- Documentation correction (PR #31).
- Security headers and SSR error-response hardening (PR #32): response security headers, enforced frame-ancestors compatible with Lovable preview, report-only CSP, and sanitized SSR error responses.
- Security/dependency audit documentation (PR 7a, #34).
- Narrow dependency remediation (PR 7b, #35): Seroval upgraded to 1.6.11; unused direct Zod and unused `vite-plugin-pwa` removed; Dependabot switched to the Bun ecosystem.

PRs #29–#35 are merged, including PR #34 (7a) and PR #35 (7b). PR #33 (local data wipe) was closed unmerged at the owner's direction; its branch is retained for reference and its changes are not on `main`.

## Security work status

**Security work for this phase is COMPLETE.** This is a statement that the agreed phase work has been completed or explicitly deferred; it is not a claim that PocketVault has no security risks or that owner-only configuration and deployment checks have been performed.

| Work | Final status | Notes |
|---|---|---|
| PR 1 — repository hygiene | Merged (#29) | Dependabot, Bun pin, non-blocking audit |
| PR 2 — small hardening | Merged (#30) | Privacy notice v2, chart CSS validation, targeted error redaction |
| PR 2 documentation follow-up | Merged (#31) | Corrected status documentation |
| PR 3 — security headers | Merged (#32) | Response headers, report-only CSP, sanitized SSR errors |
| PR 4 — local data wipe | Closed unmerged (#33) | No local-wipe feature was merged |
| PR 5 — service-worker exclusions | Deferred indefinitely | Must be addressed before offline support is ever turned on |
| PR 6 — server-side size/row limits and safe sync rejection | Deferred indefinitely | Server-side limits remain absent |
| PR 7a — documentation reconciliation | Merged (#34) | Docs-only |
| PR 7b — dependency remediation | Merged (#35) | Narrow dependency/lockfile changes |

### PRs 5 and 6 deferral assumptions

PRs 5 and 6 are deferred indefinitely based on the current small, closed-group use case and these explicitly qualified assumptions:

- **Device use:** assumed: members use their own devices.
- **New sign-ups:** new sign-ups are planned to be turned off by the owner in Lovable Cloud (not yet confirmed).

The deferral depends on both the device-use assumption and the planned sign-up restriction. Revisit it if either does not hold, including if members share devices or new sign-ups remain enabled. Reassess before expanding to a broader or less trusted user population.

## Dependency audit: final result

The dependency audit reported **30 findings before PR 7b** and **26 after PR 7b**:

| Audit | Critical | High | Moderate | Low | Total |
|---|---:|---:|---:|---:|---:|
| Before PR 7b | 1 | 14 | 14 | 1 | 30 |
| After PR 7b | 1 | 13 | 11 | 1 | 26 |

PR 7b made these narrow changes:

- Upgraded `seroval` to 1.6.11. This cleared the only finding classified as runtime-shipped in the reviewed dependency paths.
- Removed the unused direct `zod` dependency. Transitive Zod was resolved to 4.6.6.
- Removed the unused `vite-plugin-pwa` dependency and its PWA-only dependency tree.
- Changed Dependabot from the npm ecosystem to the Bun ecosystem for the repository's `bun.lock`.
- Did not force unrelated updates to `nanoid` or `source-map-js`; did not add packages or perform major upgrades.

The remaining **26 findings are in development, test, or build-tool dependency paths** and are deferred for this phase. This includes a critical finding in the tooling dependency path; deferred does not mean vulnerability-free. Revisit these findings if a development server is ever exposed to untrusted networks, or if dependency paths change. Dependabot PRs must never be merged without the owner's explicit approval.

## Final security posture and known gaps

### Implemented in the repository / verified database work

- Database grants and public default-privilege hardening from PR #26 were applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries. Anon has no access to `ledger_records` or `feedback`; authenticated retains the documented ledger and feedback grants. RLS and policies, `push_record`, and function default privileges were not changed by PR #26.
- Privacy consent gate and password recovery route are present. The recovery route has an eight-character client-side password minimum.
- Privacy notice v2 is in the repository. Accounts with prior v1 consent are expected to accept the updated notice again.
- Chart CSS inputs are validated/allowlisted.
- Project-owned error logging and telemetry wrappers apply targeted redaction to long digit runs, email-like strings, and URL query values. This is not comprehensive secret detection.
- Security response headers and sanitized SSR error responses are in the repository. CSP remains report-only except for the enforced frame-ancestors directive.
- Dependabot is configured for the Bun ecosystem and runs weekly. Dependabot PRs require owner approval before merge.

### Known technical gaps

- **Local data after sign-out:** local ledger data stays on the device after normal sign-out. PR #33 was closed unmerged, so a dedicated local-data wipe feature is not present.
- **Server-side limits:** server-side record-size limits and per-owner row limits are not implemented. PR 6 remains deferred.
- **Service-worker exclusions:** exclusions for `/reset-password` and `/privacy-notice` are pending. They must be implemented before offline support is ever turned on.
- **Offline support:** default OFF. Do not enable it as part of this phase.
- **Deployment verification:** merged source code does not prove that the published hosting layer is serving the intended headers or the latest app build.

### Owner-only items — not confirmed by the repo

The following require the owner to inspect or change external settings, perform a manual action, or verify a deployment. Repository code cannot establish that these have been completed:

- **Not confirmed by the repo — Lovable Cloud auth settings:** email auto-confirm is OFF; minimum password length is 8; anonymous sign-ins are OFF; and the redirect URL for `/reset-password` is configured correctly.
- **Not confirmed by the repo — new sign-ups:** after testing, the owner turns off new sign-ups in Lovable Cloud. This is planned, not confirmed.
- **Not confirmed by the repo — GitHub push protection:** the owner verifies/enables push protection in GitHub settings.
- **Not confirmed by the repo — publishing from Lovable:** the owner clicks Publish in Lovable and verifies the resulting published site.

**Publishing rule:** the published site does not contain any merged change until the owner clicks **Publish** in Lovable. A GitHub merge alone does not publish or deploy the change.

## Product roadmap still outstanding

| Area | Status |
|---|---|
| Full visual/UI and accessibility QA | Full browser, device, keyboard, screen-reader, and accessibility verification remains outstanding |
| Design system, illustrations, backgrounds, dark mode | Partial theme foundation exists; full redesign and cross-page QA remain |
| Navigation and core page redesign | Not completed |
| BNPL payments/reminders | Reminder engine, panels, and payment-history item details merged; full end-to-end delivery and device QA remain |
| Day/week/month/year filters | Not verified as complete on main; requires separate reconciliation |
| Responsible BNPL campaign hub | Specification only; not implemented |
| First-time tutorial | Not started; remains last |

## Guardrails

- One task, one backup branch, one feature branch, and one PR at a time. Never commit directly to `main`.
- Dependabot PRs are never merged without the owner's explicit approval.
- Do not apply database migrations.
- Do not claim a change is published based only on a GitHub merge. The owner must click Publish in Lovable.
- Preserve strict TypeScript, integer-centavo accounting, Asia/Manila date semantics, and managed-space privacy.
- Do not modify `src/lib/sync-engine.ts`, `src/lib/store.ts`, or `src/lib/remote.ts` without separate owner instructions.
- Report CI only from observed GitHub Actions results for the exact PR head SHA.
