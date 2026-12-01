# PocketVault — implementation status and security plan

Last reconciled: 2026-12-01  
Verified main baseline for this update: `bf7c29bcd26602d29d536022ce865161e4edf7d5`

This plan reports merged repository code separately from database application, owner-only configuration, and deployment. The owner's Master Brief remains the authority for product decisions.

## 1. Verified Git state

- `main` baseline for this update: `bf7c29bcd26602d29d536022ce865161e4edf7d5`.
- PRs #34 (7a, docs-only) and #35 (7b, dependency remediation) are merged.
- PRs #29–#35 are merged, except PR #33 was closed unmerged. PR #33's local-data-wipe changes are not on `main`.
- PR #27 adds a handwritten service worker and opt-in registration. Offline support remains **default OFF**.
- PR #28 adds the privacy consent gate and password reset flow; PR #30 updates the notice to `2026-11-v2`.
- PR #35 changed dependency resolution, removed unused direct Zod and unused `vite-plugin-pwa`, and changed Dependabot to the Bun ecosystem.
- The CI status check name is **`Test, lint, type-check, and build`**.

## 2. Completed work on main

- PR #24: BNPL purchase details appear in payment history.
- PR #25: BNPL in-app reminder panels.
- PR #26: database grants and public default-privilege hardening. Applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries: anon has no access to `ledger_records` or `feedback`, authenticated keeps SELECT/INSERT/UPDATE/DELETE on `ledger_records` and SELECT/INSERT on `feedback`, RLS and policies unchanged, `push_record` unchanged, and default privileges revoked for anon on future tables and sequences created by postgres in public. PR #26 did not change RLS policies, FORCE RLS, `push_record`, or function default privileges. Review `docs/security/pr-a-database-hardening.md`.
- PR #27: offline service worker, bounded app-shell/assets cache, explicit opt-in, update prompt, and emergency disable path. Default remains OFF.
- PR #28: consent gate, privacy notice v1, and password recovery route with an eight-character client-side minimum.
- PR #29: weekly Dependabot updates, Bun pinned to 1.4.5, and a non-blocking dependency audit.
- PR #30: privacy notice v2 with pinned SHA-256; chart CSS ID/key/color validation; targeted error redaction before logging and Lovable telemetry.
- PR #31: documentation status correction.
- PR #32: security response headers, enforced frame-ancestors compatible with Lovable preview, report-only CSP, and sanitized SSR error responses.
- PR #34 (PR 7a): documentation-only dependency/security status reconciliation.
- PR #35 (PR 7b): `seroval` upgraded to 1.6.11; unused direct Zod and unused `vite-plugin-pwa` removed; transitive Zod resolved to 4.6.6; Dependabot changed to the Bun ecosystem.

Earlier merged product work includes PR #8 reminder schedule engine, PR #9 even-split remainder, PR #10 Light default, PR #12 lend/repayment flow, and PR #13 reimbursement removal.

## 3. Security work: complete for this phase

**The agreed security work for this phase is COMPLETE.** This status includes explicit deferrals and known gaps below. It is not a claim that PocketVault is risk-free or that owner-only configuration and publishing tasks have been completed.

| Work | Final status | Notes |
|---|---|---|
| PR 1 — repository hygiene | Merged (#29) | Dependabot, Bun pin, non-blocking audit |
| PR 2 — small hardening | Merged (#30) | Privacy notice v2, chart CSS validation, targeted error redaction |
| PR 2 documentation follow-up | Merged (#31) | Corrected implementation status |
| PR 3 — security headers | Merged (#32) | Headers, report-only CSP, sanitized SSR errors |
| PR 4 — local data wipe | Closed unmerged (#33) | No wipe feature merged |
| PR 5 — service-worker exclusions | Deferred indefinitely | Required before offline support is ever turned on |
| PR 6 — server-side limits and safe sync rejection | Deferred indefinitely | Server-side size/row limits remain absent |
| PR 7a — documentation reconciliation | Merged (#34) | Docs-only |
| PR 7b — dependency remediation | Merged (#35) | Narrow dependency/lockfile changes |

### PRs 5 and 6: recorded assumptions

- **Device use:** assumed: members use their own devices.
- **New sign-ups:** new sign-ups are planned to be turned off by the owner in Lovable Cloud (not yet confirmed).

The PR 5/6 deferral depends on both assumptions. Revisit if either does not hold, including if members share devices or new sign-ups remain enabled. Reassess before expanding to a broader or less trusted user population.

## 4. Dependency audit: final result

The Bun 1.4.5 audit reported 30 findings before PR #35 and 26 after it:

| Audit | Critical | High | Moderate | Low | Total |
|---|---:|---:|---:|---:|---:|
| Before PR 7b | 1 | 14 | 14 | 1 | 30 |
| After PR 7b | 1 | 13 | 11 | 1 | 26 |

PR #35:

- Upgraded `seroval` to 1.6.11. This cleared the only finding classified as runtime-shipped in the reviewed dependency paths.
- Removed the unused direct `zod` dependency; transitive Zod resolves to 4.6.6.
- Removed unused `vite-plugin-pwa` and its PWA-only dependency tree.
- Changed Dependabot from npm to the Bun ecosystem for `bun.lock`.
- Did not force unrelated `nanoid` or `source-map-js` updates. No new packages or major upgrades were introduced.

The remaining **26 findings are in dev/test/build-tool dependency paths and are deferred**. One critical finding remains in the tooling dependency path; this is a risk-based deferral, not a claim that the package is vulnerability-free. Revisit if a development server is ever exposed to untrusted networks or if dependency paths change. Dependabot PRs are never merged without the owner's explicit approval.

## 5. Final security posture and known gaps

### Implemented / verified

- Database grant and public default-privilege hardening from PR #26 was applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries. Anon has no access to `ledger_records` or `feedback`; authenticated retains the documented grants. RLS/policies, `push_record`, and function default privileges were not changed by PR #26.
- Privacy consent gate and password recovery route are in the repository. The recovery route has an eight-character client-side password minimum.
- Privacy notice v2 is current; accounts with v1 consent should be prompted to accept v2.
- Chart CSS IDs, custom-property keys, and supported color syntax are validated/allowlisted.
- Project-owned error logging/telemetry wrappers redact long digit runs, email-like strings, and URL query values. This is targeted redaction, not comprehensive secret detection.
- Security response headers and sanitized SSR error responses are in the repository. CSP remains report-only except for the enforced frame-ancestors directive.
- Dependabot uses the Bun ecosystem and runs weekly. Dependabot PRs require owner approval before merge.

### Known technical gaps

- **Local data after sign-out:** local ledger data stays on the device after normal sign-out. PR #33 was closed unmerged; no dedicated local-data wipe feature is present.
- **Server-side limits:** server-side record-size limits and per-owner row limits are not implemented.
- **Service-worker exclusions:** exclusions for `/reset-password` and `/privacy-notice` are pending and must be addressed before offline support is ever turned on.
- **Offline support:** default OFF.
- **Deployment verification:** merged source does not prove that the published hosting layer serves the intended headers or latest app build.

### Owner-only items — not confirmed by the repo

Each item below requires owner action or verification outside the repository:

- **Not confirmed by the repo — Lovable Cloud auth settings:** email auto-confirm is OFF; minimum password length is 8; anonymous sign-ins are OFF; and the redirect URL for `/reset-password` is configured correctly.
- **Not confirmed by the repo — new sign-ups:** the owner will turn off new sign-ups in Lovable Cloud after testing. This is planned, not confirmed.
- **Not confirmed by the repo — GitHub push protection:** the owner verifies/enables push protection in GitHub settings.
- **Not confirmed by the repo — publishing from Lovable:** the owner clicks Publish in Lovable and verifies the published site.

**Publishing rule:** the published site does not contain any merged change until the owner clicks **Publish** in Lovable. A GitHub merge alone does not publish or deploy the change.

## 6. Remaining product work

- Full browser/device/keyboard/screen-reader accessibility QA.
- Design system, illustrations, backgrounds, dark mode, and cross-page visual QA.
- Navigation and core-page redesign.
- Full end-to-end BNPL payment/reminder and device QA.
- Day/week/month/year filter reconciliation.
- Responsible BNPL campaign hub.
- First-time tutorial (last).

## 7. Operating rules

- GitHub-first; one task, one backup branch, one feature branch, and one PR at a time. Never commit directly to `main`.
- Dependabot PRs are never merged without the owner's explicit approval.
- No live database migrations.
- Do not claim a change is published based only on a GitHub merge. The owner must click Publish in Lovable.
- Preserve strict TypeScript, integer centavos, Asia/Manila dates, and managed-space privacy.
- Do not modify `src/lib/sync-engine.ts`, `src/lib/store.ts`, or `src/lib/remote.ts` without separate owner instructions.
- Report CI only from observed GitHub Actions results for the exact PR head SHA.
