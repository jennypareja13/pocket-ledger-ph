# PocketVault — implementation status and security plan

Last reconciled: 2026-12-01  
Verified main baseline for this update: `9c054051c9cc3824f2e9cb2eaf6c719f4d03fb0e`

This plan reports merged repository code separately from database application, manual configuration, and deployment. The owner's Master Brief remains the authority for product decisions.

## 1. Verified Git state

- `main` baseline before PR 7a: `9c054051c9cc3824f2e9cb2eaf6c719f4d03fb0e`.
- PRs #29, #30, #31, and #32 are merged.
- PR #33 (local data wipe) was closed unmerged at the owner's direction. Its branch is kept; its changes are not on `main`.
- PR #27 adds a handwritten service worker and opt-in registration. Offline support remains **default OFF**.
- PR #28 adds the privacy consent gate and password reset flow. PR #30 updates the privacy notice to `2026-11-v2`. Required Auth dashboard configuration and real-device verification have not been confirmed here.
- The current CI status check name is **`Test, lint, type-check, and build`**.

## 2. Completed work on main

- PR #24: BNPL purchase details appear in payment history.
- PR #25: BNPL in-app reminder panels.
- PR #26: database grants and public default-privilege hardening. Applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries: anon has no access to `ledger_records` or `feedback`, authenticated keeps SELECT/INSERT/UPDATE/DELETE on `ledger_records` and SELECT/INSERT on `feedback`, RLS and policies unchanged, `push_record` unchanged, and default privileges revoked for anon on future tables and sequences created by postgres in public. PR #26 did not change RLS policies, FORCE RLS, `push_record`, or function default privileges. Review `docs/security/pr-a-database-hardening.md`.
- PR #27: offline service worker, bounded app-shell/assets cache, explicit opt-in, update prompt, and emergency disable path. The app does not register the worker unless the user opts in; default remains OFF.
- PR #28: consent gate, original privacy notice version `2026-11-v1`, and password recovery route with an eight-character client-side minimum.
- PR #29: weekly Dependabot updates, Bun pinned to 1.4.5, and a non-blocking dependency audit. The audit reported 30 findings (1 critical, 14 high, 14 moderate, 1 low); no packages were upgraded.
- PR #30: privacy notice version `2026-11-v2` with pinned SHA-256; chart CSS ID/key/color validation; error redaction before logging and Lovable telemetry.
- PR #31: documentation status correction.
- PR #32: security response headers, enforced frame-ancestors compatible with Lovable preview, report-only CSP, and sanitized SSR error responses.

Earlier merged product work includes PR #8 reminder schedule engine, PR #9 even-split remainder, PR #10 Light default, PR #12 lend/repayment flow, and PR #13 reimbursement removal.

## 3. Security plan and decisions

| Work | Status | Notes |
|---|---|---|
| PR 1 — repository hygiene | Merged (#29) | Dependabot, non-blocking Bun audit, pinned Bun |
| PR 2 — small hardening | Merged (#30) | Privacy notice v2, chart CSS validation, error redaction |
| PR 2 docs follow-up | Merged (#31) | Corrected implementation status |
| PR 3 — security headers | Merged (#32) | Headers, report-only CSP, safe SSR error responses |
| PR 4 — local data wipe | PR #33 closed unmerged | Branch retained; no wipe feature merged |
| PR 5 — service-worker exclusions | Deferred indefinitely | Small closed user group; assumed: members use their own devices; new sign-ups are planned to be turned off by the owner in Lovable Cloud (not yet confirmed) |
| PR 6 — server-side size/row limits | Deferred indefinitely | Small closed user group; assumed: members use their own devices; new sign-ups are planned to be turned off by the owner in Lovable Cloud (not yet confirmed) |
| PR 7a — docs-only audit triage | Separate PR | May self-merge after exact-head CI passes |
| PR 7b — narrow dependency remediation | Separate PR | Owner approval required before merge |

PRs 5 and 6 are deferred indefinitely because PocketVault is used by a small closed group; assumed: members use their own devices; and new sign-ups are planned to be turned off by the owner in Lovable Cloud (not yet confirmed). The deferral depends on both the device-use assumption and the planned sign-up restriction. Revisit the deferral if either does not hold, including if members share devices or new sign-ups remain enabled. Reassess before expanding to a broader or less trusted user population.

No live database migration is part of PR 7.

## 4. Dependency audit: triage and PR 7b plan

The PR #29 Bun 1.4.5 audit reported 30 findings: 1 critical, 14 high, 14 moderate, and 1 low.

PR 7b is limited to the following:

1. Upgrade `seroval` 1.6.8 to 1.6.11, the lowest patched version identified, using the smallest compatible resolution mechanism. Verify TanStack router-core and start-client-core still resolve and work.
2. Remove `vite-plugin-pwa` only after confirming there are no imports/references in `vite.config.ts`, `src/`, `scripts/`, or CI, and that `@lovable.dev/vite-tanstack-config` does not need it. Then use the CI audit to verify which `glob`, `brace-expansion` 5.x, and `minimatch` 10.x findings disappear.
3. Search recursively for `zod` in first-party source, scripts, and configuration using a temporary CI grep step. Remove the direct dependency only if there are no first-party uses and tsc, tests, and production build pass. Verify `@hookform/resolvers` has Zod as an optional peer. Resolve transitive Zod 4.x to 4.6.6 only if compatible without a major upgrade; otherwise skip.
4. Include `nanoid` 3.3.18 and `source-map-js` 1.2.2 only if they come with the smallest lockfile diff.
5. Generate the Bun lockfile through a temporary CI step running non-frozen `bun install` after manifest changes; print and transfer the exact generated diff, then remove the temporary step before the final head. Never hand-edit lockfile content or integrity hashes.
6. Verify whether Dependabot supports the `bun` ecosystem and whether it is appropriate for `bun.lock`; change the current `npm` entry only if confirmed.
7. Report exact patched-version registry publish dates and flag any version less than 14 days old.
8. Run the audit again and report before/after counts. Require exact-head CI success including tests, lint, TypeScript, production build, generated route-tree check, production route verification, and offline build check.

The two Seroval advisories are the first priority because the prior dependency paths enter TanStack router/runtime packages. Zod findings have mixed paths and require a production artifact check to establish what ships. The `vite-plugin-pwa` removal is conditional on proving the package is unused.

### Explicitly deferred dev/build-tool findings

Do not upgrade `@vitest/mocker`, ESLint-related `brace-expansion`, Vite, `launch-editor`, `shell-quote`, `js-yaml`, or legacy `esbuild` in PR 7b. The current audit paths place these in test, development-server, or build tooling rather than the built application. Revisit if a development server is exposed to untrusted networks or dependency paths change. This is a risk-based deferral, not a statement that these packages are vulnerability-free.

No major upgrades or new packages are allowed. PR 7b must remain unmerged until the owner reviews the complete changes, exact-head CI, production/offline checks, audit delta, and registry publish dates, then explicitly approves.

## 5. Known gaps and deployment caveats

- **Local data remains after normal sign-out.** Normal sign-out does not wipe the local ledger. PR #33 was closed unmerged, so the local wipe feature was not delivered.
- **No server-side record-size or per-owner row limits.** These controls remain unimplemented; PR 6 is deferred indefinitely.
- **Service-worker route exclusions are pending.** Exclusions for `/reset-password` and `/privacy-notice` must be added before offline support is ever turned on.
- **Offline support default OFF.** PR #27's service worker is opt-in; do not enable it by default.
- **Database hardening scope:** PR #26 Applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries: anon has no access to `ledger_records` or `feedback`, authenticated keeps SELECT/INSERT/UPDATE/DELETE on `ledger_records` and SELECT/INSERT on `feedback`, RLS and policies unchanged, `push_record` unchanged, and default privileges revoked for anon on future tables and sequences created by postgres in public. PR #26 did not change RLS policies, FORCE RLS, `push_record`, or function default privileges.
- **Privacy notice:** current notice is `2026-11-v2`; accounts with v1 consent should be prompted to accept v2. Auth dashboard settings and real-device consent/recovery tests are not verified here.
- **Security headers:** PR #32 is merged, but the actual published hosting response still needs deployment verification.
- **Error redaction:** project-owned wrappers redact long digit runs, email-like strings, and URL query values. This is targeted redaction, not comprehensive secret detection.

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
- PR 7a is docs-only and may be self-merged only after successful CI on its exact head SHA.
- PR 7b must not be merged until the owner has reviewed every changed file and explicitly writes `approved`.
- No live database migrations. Claude applies reviewed migrations after owner review.
- No publishing/deployment claims based only on a merged PR.
- No major upgrades and no new packages in PR 7b.
- Preserve strict TypeScript, integer centavos, Asia/Manila dates, and managed-space privacy.
- Do not modify `src/lib/sync-engine.ts`, `src/lib/store.ts`, or `src/lib/remote.ts` in PR 7.
- Report CI only from observed GitHub Actions results for the exact head SHA.
