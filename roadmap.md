# PocketVault roadmap and implementation status

Last reconciled: 2026-12-01  
Verified main baseline for this update: `9c054051c9cc3824f2e9cb2eaf6c719f4d03fb0e`

This document distinguishes merged repository code from database operations, manual configuration, and unverified deployment state. The owner's Master Brief remains the authority for product decisions.

## Recently completed implementation batches

The following changes are merged to `main`:

- BNPL reminder engine and unit tests (PR #8). The engine is not proof of operating-system or push notification delivery.
- BNPL even-split remainder handling (PR #9).
- Light as the default theme (PR #10).
- Lend and repayment dialog flow (PR #12).
- Reimbursement functionality removal (PR #13).
- BNPL purchase details in payment history (PR #24).
- BNPL in-app reminder panels (PR #25).
- Database grant and public default-privilege hardening migrations (PR #26). Applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries: anon has no access to `ledger_records` or `feedback`, authenticated keeps SELECT/INSERT/UPDATE/DELETE on `ledger_records` and SELECT/INSERT on `feedback`, RLS and policies unchanged, `push_record` unchanged, and default privileges revoked for anon on future tables and sequences created by postgres in public. The migrations do not alter RLS policies, FORCE RLS, or the `push_record` function; see `docs/security/pr-a-database-hardening.md`.
- Offline app shell and service worker support (PR #27). **Opt-in only; default OFF.** Registration requires explicit local opt-in. This is not a claim that offline support is enabled for users.
- Privacy consent gate, privacy notice version `2026-11-v1`, and password reset flow (PR #28). PR #30 updates the notice to version `2026-11-v2`. Required Auth dashboard configuration and real-device verification are separate manual checks and are not confirmed here.
- Repository hygiene (PR #29): weekly Dependabot updates, pinned Bun 1.4.5, and a non-blocking dependency audit. No packages were upgraded.
- Small security hardening (PR #30): exact privacy notice v2, chart CSS ID/key/color allowlisting, and redaction of sensitive error text before logging or Lovable telemetry.
- Security headers and SSR error-response hardening (PR #32): response security headers, enforced frame-ancestors compatible with Lovable preview, report-only CSP, and sanitized SSR error responses.

PRs #29–#32 are merged. PR #33 (local data wipe) was **closed unmerged** at the owner's direction; its feature branch is kept for reference and none of its changes are on `main`.

## Security completion plan and status

| Work | Scope | Current status |
|---|---|---|
| PR 1 | Repository hygiene: Dependabot, non-blocking dependency audit, pinned Bun, status documentation | Merged as PR #29 |
| PR 2 | Privacy notice v2, chart CSS injection hardening, error-report redaction | Merged as PR #30 |
| PR 2 docs follow-up | Correct status documentation | Merged as PR #31 |
| PR 3 | Security response headers, report-only CSP, safe SSR error responses | Merged as PR #32 |
| PR 4 | Explicit per-user local-data wipe | PR #33 closed unmerged; branch kept |
| PR 5 | Service-worker exclusions | Deferred indefinitely |
| PR 6 | Server-side size/row limits and terminal sync rejection | Deferred indefinitely |
| PR 7a | Security/dependency status documentation | This docs-only PR |
| PR 7b | Narrow dependency remediation | Separate PR; requires owner approval before merge |

PRs 5 and 6 are deferred indefinitely because PocketVault is used by a small, closed group; assumed: members use their own devices; and new sign-ups are planned to be turned off by the owner in Lovable Cloud (not yet confirmed). The deferral depends on both the device-use assumption and the planned sign-up restriction. Revisit the deferral if either does not hold. This is a scoped risk decision, not a claim that the deferred controls are unnecessary for a broader or less trusted deployment.

No migration is to be applied by this workflow.

## Dependency audit triage and remediation plan

The Bun 1.4.5 audit in PR #29 reported 30 findings: 1 critical, 14 high, 14 moderate, and 1 low. The findings were triaged by whether the affected dependency can reach the built browser/server application or is confined to development/build tooling.

### Planned PR 7b scope

1. Upgrade `seroval` from 1.6.8 to 1.6.11, the lowest patched version identified in the audit, using the smallest compatible resolution mechanism. Verify the TanStack router-core and start-client-core dependency paths and run the complete CI suite.
2. Remove `vite-plugin-pwa` only if repository-wide inspection confirms that it is unused and that `@lovable.dev/vite-tanstack-config` does not require it. This is expected to remove the associated `glob`, `brace-expansion` 5.x, and `minimatch` 10.x audit paths; the final audit must confirm the actual result.
3. Investigate Zod from first-party source and config files using a temporary recursive grep in CI. Remove the direct Zod dependency only if there are no first-party usages and TypeScript, tests, and production build pass without it. Confirm `@hookform/resolvers` treats Zod as an optional peer. Resolve transitive Zod 4.x to 4.6.6 only if a compatible resolution works without a major upgrade; otherwise leave it unchanged and document why.
4. Apply `nanoid` 3.3.18 and `source-map-js` 1.2.2 only if they are included naturally in the smallest lockfile change; do not force unrelated lockfile churn.
5. Generate `bun.lock` only through a temporary CI step that applies the manifest changes, runs non-frozen `bun install`, and prints the exact lockfile/manifest diff. Remove that temporary step before the final PR head. Do not hand-edit lockfile content or integrity hashes.
6. Check whether Dependabot supports the `bun` ecosystem and whether it is appropriate for this repository's `bun.lock`. Change the current `npm` ecosystem entry only if support is confirmed.
7. Report the registry publish date of every exact patched version and flag any version published fewer than 14 days before review.
8. Re-run the audit and compare the before/after counts. CI must pass on the exact final PR head, including tests, lint, TypeScript, production build, generated route-tree check, production route verification, and offline build check.

The previous audit classified these findings as runtime-relevant or potentially runtime-relevant: `seroval` (two advisories through TanStack router/runtime paths) and Zod (mixed direct/transitive paths; whether it ships must be verified in the production artifact). The planned removal of unused `vite-plugin-pwa` is intended to clear its associated `glob`, `brace-expansion` 5.x, and `minimatch` 10.x paths if the package is genuinely unused.

The following findings are deferred from PR 7b: `@vitest/mocker`, `eslint`-related `brace-expansion`, `js-yaml`, `launch-editor`, `shell-quote`, legacy `esbuild`, and Vite/dev-server findings. They are confined to test, development-server, or build tooling rather than the built application based on the current dependency paths. Revisit them if a development server is exposed to untrusted networks or if the dependency paths change. This deferral is risk-based and does not mean those packages are vulnerability-free.

No major upgrades and no new packages are permitted in PR 7b. PR 7b must remain open until the owner reviews the full changed files, exact-head CI, production/offline checks, audit delta, and patched-version publish dates, then explicitly writes `approved`.

## Current security posture and known gaps

- **Database grants:** PR #26 is merged. Applied to the live database by Claude through the Lovable database connection and verified afterward with read-only queries: anon has no access to `ledger_records` or `feedback`, authenticated keeps SELECT/INSERT/UPDATE/DELETE on `ledger_records` and SELECT/INSERT on `feedback`, RLS and policies unchanged, `push_record` unchanged, and default privileges revoked for anon on future tables and sequences created by postgres in public. PR #26 did not change RLS policies, enable FORCE RLS, change `push_record`, or revoke default function EXECUTE privileges. Do not describe this as complete database security.
- **Offline storage:** PR #27 is merged, but the service worker is opt-in and default OFF. Do not enable it by default. If offline support is ever turned on, service-worker exclusions for `/reset-password` and `/privacy-notice` must be addressed first.
- **Consent and recovery:** PR #28 provides the consent gate and password reset flow. PR #30 changes the notice version to `2026-11-v2`, so accounts with v1 consent must accept the updated notice again. Auth provider settings and real-device flows still need manual verification.
- **Chart CSS injection:** PR #30 validates chart IDs, custom-property keys, and supported color syntax before generating the style element. Unsupported values are dropped.
- **Error diagnostics:** PR #30 redacts long digit runs, email-like strings, and URL query values before project-owned server logging and before passing exception messages/stacks to Lovable's injected telemetry hooks. This is targeted redaction, not a guarantee that every possible secret format is removed.
- **Local data after sign-out:** normal sign-out does not wipe the local ledger. Local data stays on the device after normal sign-out. PR #33 was closed unmerged, so no explicit local wipe feature from that PR is present on `main`.
- **Server-side abuse limits:** server-side record-size limits and per-owner row limits are not implemented. PR 6 is deferred indefinitely.
- **Service-worker route exclusions:** exclusions for `/reset-password` and `/privacy-notice` are pending and must be implemented before offline support is ever turned on. Offline support remains default OFF.
- **Security headers:** PR #32 is merged. Its presence in source does not independently prove the deployed hosting layer is serving every header; verify the published response when deployment QA is performed.

## Product roadmap still outstanding

| Area | Status |
|---|---|
| Full visual/UI and accessibility QA | Source-level audit exists; full browser, device, keyboard, screen-reader, and accessibility verification remains outstanding |
| Design system, illustrations, backgrounds, dark mode | Partial theme foundation exists; full redesign and cross-page QA remain |
| Navigation and core page redesign | Not completed |
| BNPL payments/reminders | Reminder engine, panels, and payment-history item details merged; full end-to-end delivery and device QA remain |
| Day/week/month/year filters | Not verified as complete on main; requires separate reconciliation |
| Responsible BNPL campaign hub | Specification only; not implemented |
| First-time tutorial | Not started; remains last |

## Guardrails

- One task, one backup branch, one feature branch, and one PR at a time. Never commit directly to `main`.
- PR 7a is docs-only and may be self-merged only after CI passes on the exact PR head SHA.
- PR 7b contains dependency changes and must not be merged until the owner reviews the full diff and explicitly writes `approved`.
- Do not apply database migrations. Claude applies reviewed migrations after owner review.
- Do not publish, deploy, or claim a feature is live based only on a merged PR.
- No major upgrades and no new packages in PR 7b.
- Preserve strict TypeScript, integer-centavo accounting, Asia/Manila date semantics, and managed-space privacy.
- Do not modify `src/lib/sync-engine.ts`, `src/lib/store.ts`, or `src/lib/remote.ts` as part of PR 7.
- Report CI only from observed GitHub Actions results for the exact head SHA.
