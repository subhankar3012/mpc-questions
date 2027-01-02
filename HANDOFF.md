# MPC Questions handoff | 2 January 2027

## LATEST LIVE CHECKPOINT (2 January 2027, 19:21 IST — Read This First!)

**Phase 3 is LIVE & END-TO-END VERIFIED in production!** All 7 real live event types have been confirmed in `public.admin_deliveries` with `state = 'sent'`, `attempts = 1`:

| Event (`public.admin_deliveries`) | State | Attempts | Sent (IST) |
| --- | --- | ---: | --- |
| `admin.login.new_device` | **`sent`** | 1 | 2 Jan 2027, 19:14:18 |
| `daily.digest:2027-01-01` | **`sent`** | 1 | 2 Jan 2027, 19:15:18 |
| `admin.logout` (1st) | **`sent`** | 1 | 2 Jan 2027, 19:17:04 |
| `admin.password.reset_requested` | **`sent`** | 1 | 2 Jan 2027, 19:17:17 |
| `admin.password.changed` | **`sent`** | 1 | 2 Jan 2027, 19:18:27 |
| `admin.login` (known device) | **`sent`** | 1 | 2 Jan 2027, 19:19:02 |
| `admin.logout` (2nd) | **`sent`** | 1 | 2 Jan 2027, 19:19:52 |

### Live Production Versions
- **Supabase (`wkrdiyrtylwyhuhumcik`, PG 17.6):** `20270102000300_admin_updates.sql` applied + defense-in-depth grants (`anon` revoked all on `public.admin_deliveries`; `authenticated` SELECT-only via `read_mfa_deliveries`; `service_role` insert/update). `6/6` new indexes, `19/19` `mpc_admin_must_use_totp` restrictive policies, `admin_deliveries` in `supabase_realtime`, `verified_totp_factors = 1`. Data intact: **`422` approved papers, `802` images, `32` syllabi**.
- **Google Apps Script (`Portfolio Notifications`, shared deployment, SAME `/exec` URL):** **Version 2** (`Code.gs` + `MPC.gs` + independent 32-byte `MPC_RELAY_SECRET`). Both `check-mpc-relay.mjs --check` and `Portfolio/scripts/check-relay.mjs` → **PASS**. Automated `[TEST] mpc-first-qa-01` Gmail inbox receipt **CONFIRMED**.
- **Cloudflare Worker (`mpc-r2-upload`):** Active Version ID **`8818be30-7220-4687-b269-d8edadaf5ee2`** (rollback: `c6b7efd9-d73b-4c08-adc5-553ae52afc36`). All 6 secrets preserved. Flags ON: `MPC_MAIL_START_AT=2027-01-02T13:09:00.000Z`, `MPC_MAIL_ENABLED=true`, `MPC_DAILY_ENABLED=true`, `MPC_OPERATIONS_ENABLED=true` (`*/5 * * * *`).
- **Cloudflare Worker (`mpc-syllabus-cron-worker`):** Live (`*/5 * * * *`, `unpdf` + R2, `₹0` cost). **`32/32` syllabi DONE** (`1,885` pages, `2,904,747` chars, `0` errors). Auto-wakes on new syllabus uploads.
- **Cloudflare Worker (`mpc-ocr-cron-worker`):** Live (`*/5 * * * *`, `smart` placement). **`422/422` approved papers DONE** (`0` failed).
- **Frontend (`origin/main`):** **`19c0ae2`** pushed & auto-deployed via Cloudflare Pages.

### Bugs Found & Fixed During Live Rollout (Not Caught in Offline Mocks)
1. **`fetch(..., { redirect: 'error' })` throws `TypeError` on Cloudflare Workers (`compatibility_date = 2025-01-01`):** Single bug that broke `/api/access/login` (`503`), forgot-password recovery, and all `admin_deliveries` inserts. Replaced `redirect: 'error'` with `redirect: 'manual'` across `admin-access.mjs`, `admin-updates.mjs`, `elastic.mjs`, and `publishing-events.mjs` (`19c0ae2`, `38/38` tests pass).
2. **`Portfolio Notifications` Apps Script missing `MPC.gs` & 50-property UI cap:** `Code.gs` already dispatched to `mpcRelay_(e)` while `MPC.gs` was absent (`{"ok":false}`). Added `MPC.gs`, deleted expired `hour.2026122719` log key to fit within the 50-row UI limit, added `MPC_RELAY_SECRET`, and redeployed existing deployment as **Version 2**.
3. **Secret trailing whitespace / CRLF hardening:** Added defensive `.trim()` on `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `MPC_RELAY_SECRET`, `MPC_OWNER_EMAIL` in `admin-access.mjs` & `admin-updates.mjs` (`8f8ddd0`).
4. **Cloudflare Pages SSG build blocker (`b89b01c`–`458e2d0`):** `generate-static-site.js` threw 404 on missing `paper_analysis` table and `ReferenceError: policies is not defined`. Fixed in `3f4aed8` (`.catch(() => [])` + removed leftover undefined block).
5. **Syllabus Reader UI & legacy non-Unicode Odia PDF font:** Replaced uncollapsed 86-page raw dump with leak-filtered, line-reflowed collapsible `<details>` page cards + working search (`39b33bc`), and detected broken non-Unicode Odia CMaps (`odia-syllabus-2024` only) to show clean `Open Page X PDF` link cards (`354c378`).
6. **B.Com Sem 1 Entrepreneurship Development (`2d70c4`):** Gemini returned `0` chars twice; visually verified valid 122 KB WebP scan and saved exact `admin_verified` OCR HTML directly (`done`).

### Remaining Minor Upgrades & Follow-Ups
- Observe **21:00 IST** cutoff tonight (`daily.digest:2027-01-02`) alongside the already-verified `daily.digest:2027-01-01`.
- Optional: add lightweight Supabase REST proxy on `mpcquestions.com` Worker to shield Indian ISP users from sporadic `*.supabase.co` routing timeouts.
- Elasticsearch remains **`PENDING`** (no approved cluster configured; Supabase hybrid search + 6 new PG indexes active).
- Continue Admin redesign Batch 4+ and editorial backlog when requested by owner.
- Full evidence & rollback steps: [PHASE_3_PRODUCTION_VERIFICATION.md](docs/PHASE_3_PRODUCTION_VERIFICATION.md).

---

Latest owner direction, 2 January 2027. Antigravity handles live testing and deployment. Reuse the existing Portfolio Notifications Apps Script with owner-only delivery, a separate MPC signing secret and a scoped handler. The local bundle supersedes the separate project plan. No live send or release. [Antigravity mail handoff](docs/ANTIGRAVITY_MAIL_HANDOFF.md).

Admin access follow-up. The local test widget returns example.com without an action. The Vite adapter accepts that verified test response only with loopback UI and loopback Supabase. The current local configuration targets hosted Auth, so actual login and recovery remain blocked until a dedicated matching Turnstile pair is configured. No production change. Use a dedicated development widget approved for localhost. Set VITE_TURNSTILE_SITE_KEY in ignored .env.local and TURNSTILE_SECRET_KEY in ignored cloudflare-worker/.dev.vars. Restart Vite and use http://localhost:5173. Keep secrets out of chat and client code. Do not use real credentials on a LAN HTTP address. Confirm the Supabase reset redirect separately before an authorised email test. See [Cloudflare test response](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

Local admin access now uses same-origin /api/access routes in Vite and the configured Worker in production. Login, recovery and password settings strip whitespace from email and password inputs. Existing passwords containing spaces require recovery. Vite reuses the Worker access handler with in-memory limits. It reads the private development allowlist or ADMIN_EMAIL server-side, uses no service role and skips delivery writes. Restarting Vite clears local counters. The current local Auth URL points to hosted Supabase. Use an isolated project for real sign-in and recovery tests. Check matching Turnstile action, hostname and recovery redirect before release. Run node scripts/test-local-admin-access.mjs and node scripts/test-access-pages.mjs with mocked providers.

Phase 3 local checkpoint, 2 January 2027. Portfolio-style recovery, required TOTP, backup selection, alert queue, 21:00 IST digest, Realtime dashboard, database indexes and optional Elasticsearch are implemented locally. No new hosted changes. Keep release gates open for staging, real delivery, search freshness and device history. Batch 4 remains on hold. [Tests, migration order and rollback](docs/PHASE_3_ACCESS.md).

## Owner instructions

## Ari | Start here · 2 January 2027

Local verification on 2 January 2027 restored shared paper HTML and removed unconditional ad scripts. The offline build matched 422 approved URLs, 422 transcriptions and 422 identical Worker responses. All 422 remain thin in the no-analysis fixture. The OCR monitor searches beyond 200 records. No release or data changes. See [phase recheck](docs/MASTER_TODO.md#phase-recheck--2-january-2027). Keep the Phase 2 live checks and Batch 3 sign-off open. The OCR log item overlaps Batch 4. The paper workspace remains pending.

Batches 0–2 are owner-approved. Batch 3 is locally reviewed and awaits owner approval. Keep Batch 4 on hold. Local Today reads rebuild attempts and confirmed deployments separately. Worker logging is local and the trusted Pages completion integration is pending. See the [single tracker](docs/MASTER_TODO.md#admin-redesign-batches) and [desktop](docs/admin-batch-3/today-verified-1440.png) and [phone](docs/admin-batch-3/today-verified-390.png) fixtures.

2 January local recheck passed for S01 safety checks, isolated S02 and M05 tests, six auth scenarios, 34 admin route variants, TypeScript and the offline build. Snapshot checks covered 422 approved papers in both static and Worker output, 799 scans and 62 unchanged verified records. The four rejected owner test uploads are excluded and untouched.

On 2 January 2027 the owner requested a simpler student view. Keep Question Bank, Syllabus and Upload plus Search and Support. Remove course, syllabus and article suggestions from paper details. Preserve standalone URLs, study notes and previous-year papers. TypeScript, the 417-paper offline build, the Hindi AEC 2026 HTML check and the shared paper renderer check passed. No live changes.

On 2 January 2027 the owner authorised pending database changes. Supabase now has scan revision history, analysis review with ads off and publishing events. No Worker or frontend release, R2 operations or content edits. See [database verification](docs/DB_VERIFICATION_20270102.md). Keep S02 and S03 open. Do not start S04 automatically.

No further production action or deployment without owner approval. Preserve uncommitted work. The earlier migration checklist below is retained for reference. Do not run it again.

## Earlier local baseline before the database rollout

- S01 verified earlier by read-only export. Ignored backups/s01-1798868987157.local contains three JSON tables and checksums. 426 papers, 802 images, 772 keys, 30 keys shared across papers, 0 structured questions. No object backup. Keep private.
- S02 open. Local Worker retains both scan prefixes, refuses exact/prefix cleanup, uses create-only writes and deletes only the parent paper via database cascades. Abandoned uploads persist. Direct URLs can remain accessible. Never reinstate the earlier destructive cleanup Worker.
- 21 tests passed including mocked replay of the 30 keys. Set MPC_SCAN_INVENTORY to the private paper_images.json and run node --test scripts/test-p0-safety.mjs scripts/test-shared-scans.mjs. TypeScript and offline build passed with December fixture. Never deploy that dist.
- S03–S05 remain open. See docs/MASTER_TODO.md for the full queue.

## Database agent checklist for later approval

1. Rehearse on isolated staging. Verify v2 parent and page FKs, page uniqueness/order, public.is_admin(uuid), OCR fields referenced by the function, service role privileges, RLS, and history access. Check existing schema for drift. Do not run the full migration directory, the clean schema or 20261231000000_ocr_cron_queue.sql. The latter drops a constraint/index and updates data. Paper analysis is independent.
2. Before any approved rollout refresh row backups and verify object bytes, retention and lifecycle rules separately. Pause mutations including legacy cleanup during cutover. Confirm no older clients or jobs can remove shared objects.
3. First S02 migration is supabase/migrations/20270102000100_scan_revisions.sql only, inside a transaction. Check table, grants and function before commit. Roll back on mismatch. The migration adds history and a service-only RPC. No backfill. Verify ordinary users cannot read history or execute the RPC. History SELECT is also withheld from service_role by design in the fixture. Check actual default grants separately.
4. Only after separate approval release the guarded Worker, verify immutable writes and deletion protections, then release the admin frontend with a fresh build. Confirm functional rollback and stale-save rejection on disposable fixtures before release. Never test deletion on live papers.

## Rollback plan

- Before commit use ROLLBACK. A failed revision RPC rolls back history and page references together. Leave staged objects untouched. On timeout inspect history and current keys before retry.
- After release disable revision writes and pause cleanup, roll back the UI if needed and retain the guarded Worker. Keep the additive table, history and objects. Do not drop schema or restore the whole database.
- For one bad committed revision, the authorized DB operator must inspect previous_pages in page order and verify old bytes, MIME, dimensions and metadata. Confirm the current ordered keys still equal that revision's new_pages. With a verified admin actor use commit_scan_revision with current keys as expected and prior page metadata as staged, recording a second revision. Stop on any mismatch, protected OCR or newly verified edits. Verify both papers and both history rows. Never overwrite or delete objects. No automatic rollback UI.

## S02 local rehearsal results | 2 January 2027

Windows setup from project root, dependencies isolated under ignored scratch/s02-lab. Run npm install --prefix scratch/s02-lab --no-audit --no-fund @embedded-postgres/windows-x64@17.12.0-beta.19 pg@8.23.1 miniflare@4.20260730.0 then node scripts/test-s02-local.mjs. Existing lab dependencies are already installed. Each run creates a fresh loopback cluster, synthetic rows and an ephemeral Miniflare R2 bucket. First run stalled on inherited output pipes and was terminated. Fixed runner passed with exit 0 and shut down. No test processes left.

Passed on PostgreSQL 17.12 with the actual S02 migration and Worker handlers. Exact and prefix cleanup blocked, duplicate write rejected, forced history INSERT and page-two UPDATE failures left original rows and bytes intact. Successful switch, stale save rejection, restricted history reads, parent FK rejection and compensating revision passed. Verified two history rows, the second paper and all four byte buffers.

Limits: synthetic WebP-header payloads test byte preservation only. Two fixture papers share two keys. PostgreSQL uses a minimal schema with the v2 image table, simulated roles and is_admin. JWT and PostgREST are adapters. No hosted R2, deployed Worker, full Supabase or browser tests. Leave S02 open for the next database agent. No live action during S02.

## S03 local MFA work | 2 January 2027

Local application and Worker changes only. No live reads, migrations, deployment or real logins for S03. Keep S03 open for direct database enforcement and hosted integration verification by the database agent after explicit authorization.

- AdminLayout rechecks session identity, current token, expiry and admin role before activation. Cancellation invalidates outstanding checks. The Chrome test caught a delayed successful challenge persisting a token after cancellation. The fixed handler clears that local session and the reload test passes.
- mfaService distinguishes a verified session, a TOTP challenge and an unenrolled session. Lookup errors or inconsistent responses block access. SecuritySettings shows Retry instead of offering setup when status is unknown.
- Worker rejects missing, malformed or expired token expiry and missing or inconsistent factor arrays. AAL1 with an explicit empty factor list remains eligible with a confirmed admin role. Verify the hosted Auth response for an unenrolled user on isolated staging. An omitted factors field will be denied. Avoid weakening checks to work around a provider mismatch.
- Run node scripts/test-s03-browser.mjs with Chrome installed and playwright-core@1.56.1 under scratch/s03-lab. Actual React layout, mocked Auth/RPC and blocked external requests. Six scenario groups passed including retry, abandoned and verified refresh, delayed success after cancel, expiry, failed refresh and revoked role. 21 local P0 and scan tests passed including inventory replay.
- No S03 database migration prepared. On an isolated Supabase copy review privileged policies, views and RPCs under anonymous, student, unenrolled admin, enrolled AAL1 and verified AAL2 sessions. Role-only is_admin is insufficient for step-up checks. Keep role discovery available before TOTP, enforce assurance on privileged operations, and test service-role jobs separately. Confirm no privileged side effects on denial. Review any migration and rollback with owner before live work. If access checks fail, keep privileged actions paused.

## Latest owner direction · Admin redesign

The owner supplied a batch sequence after the planning pass. Follow the [single tracker](docs/MASTER_TODO.md#admin-redesign-batches). Wait for screenshot approval before proceeding. Keep S02 gated, use no production resources, and leave donation wording to the owner.
Archive data fix is isolated in local commit bcbfe64 on admin-batch0-review. Navigation, screenshots, test script and tracker are in the working tree for owner review alongside pre-existing work. Do not stage the entire tree. No push or merge.

## Batch 1 | 2 January 2027

Local design work uses src/components/admin/AdminUI.tsx and admin.css. Public fonts and the protected Support button are unchanged. The archive still scrolls horizontally on mobile and the shell retains its section strip pending Batches 4 and 2 respectively. The five job statuses use icons plus text. Running is the UI label for ongoing. No stored status changes.

Replay with MPC_TEST_SNAPSHOT pointing at backups/mpc-20261228-306b37e565.local for the offline build only. Then run node scripts/test-admin-batch0.mjs, node scripts/test-s03-browser.mjs and the P0 tests above. Browser fixtures use synthetic data, a local test path and intercepted requests. The first script now captures docs/admin-batch-1 without overwriting docs/admin-batch-0. Review desktop and phone evidence with the owner before starting the next batch. No live resources, deployment, push or merge.

## Batch 2 | 2 January 2027

The shared registry in src/pages/admin/adminRouteRegistry.ts drives AdminNavigation.tsx. Reports shows donation submissions, Settings keeps payment controls and Inbox counts pending uploads only. The old Content and Settings URLs still resolve. Phone tables still scroll horizontally until Batch 4.

Repeat the offline build and browser commands above. The navigation script now captures docs/admin-batch-2 using synthetic records and intercepted requests. See [review evidence](docs/MASTER_TODO.md#admin-redesign-batches). Some route bodies are stubs. Verify real service behaviour separately only when authorised. Six auth scenarios and 21 safety tests passed locally including 30 shared keys.

No deployment, push, production access or database work. This navigation change needs no migration. Roll back the navigation UI and styles together to the approved Batch 1 version if needed. Keep previous database work separate. Wait for owner review.
Final verification passed with npx tsc --noEmit and the offline build. Two consecutive browser runs passed 34 route variants, 360/390/720/768/1024/1440 px widths, CSS zoom at 200%, keyboard navigation and the mobile drawer. Phone tab labels were rechecked after removing their icons.

## Batch 3 | 2 January 2027

Local Today now merges three independent read queries with exact counts and oldest-first ordering. The queue parameter filters Today and focus opens one UUID in Uploads, Paper issues or Messages. Approval remains in Uploads. The focused screen hides bulk approval. Pending reads now join departments and propagate errors. The public Navbar restores Question Bank, Syllabus and Upload, retaining Search, Support and the other routes.

Job cards read the latest available approved OCR and syllabus row updates, not a complete job history. Publishing shows the latest published paper_analysis save. No durable rebuild attempt or completion history was found. A future authorised backend task would need to record both before reporting successful delivery. Do not infer deployment from a save. Security shows up to six groups from the latest 60 audit records. Successful logins group by email and date.

No live access, push, migration or deployment. No new migration is needed for the UI. Keep any publishing telemetry work separate for the database owner. For rollback restore the approved Batch 2 dashboard and Inbox reads, remove the Today styles/import and restore the prior navbar separately if requested. Earlier local changes are uncommitted, so do not reset the workspace. Screenshots under docs/admin-batch-3 use local fixtures. See [review tracker](docs/MASTER_TODO.md#admin-redesign-batches).
Final checks passed with the offline snapshot, npx tsc --noEmit, npm run build, node scripts/test-admin-batch0.mjs (repeat run including 34 route variants, 360/390/768/1024/1440 px Today, focused record requests, outage and empty states, and both student menus), node scripts/test-s03-browser.mjs (six scenarios) and 21 local safety tests including 30 shared keys. Desktop and phone captures were visually reviewed. These checks do not validate live services.

2 January 2027. Local relay templates include HTML and plain text, IST event times and next steps. For configured admins, rejected login challenges are grouped per email per 15-minute window. Password failures notify on attempts 1, 3 and 5 per address and account window. Local Vite skips delivery writes. Run node scripts/test-mail-templates.mjs for previews. Automatic delivery is still pending. One owner-requested [TEST] preview was sent manually through Gmail and verified in Sent at 5:56 PM IST. Do not resend. Inbox receipt and automated relay delivery remain unverified. No deployment. Merge the MPC handler into Portfolio Notifications before activating new Worker events.
