# MPC Questions master TODO

## Live Completed Items (2 January 2027, 19:21 IST)

- [x] **D07 · Live Admin login, TOTP, recovery & reset** · **2 Jan 2027** (`19c0ae2`, `mpc-r2-upload` `8818be30`). Fixed Cloudflare Workers `redirect:'error'` `TypeError` (`admin-access.mjs`, `admin-updates.mjs`, `elastic.mjs`, `publishing-events.mjs`) + `.trim()` hardening (`8f8ddd0`). Live owner login (new & known device), existing TOTP, forgot-password, password change, and logout all verified end-to-end.
- [x] **D09 · Automated security alerts via shared Portfolio Apps Script** · **2 Jan 2027**. Merged `MPC.gs` + `MPC_RELAY_SECRET` into `Portfolio Notifications` **Version 2** (same `/exec` URL; Portfolio `check-relay.mjs` → `PASS`). Live `public.admin_deliveries` verified `state='sent', attempts=1` for `admin.login.new_device`, `admin.login`, `admin.logout`, `admin.password.reset_requested`, `admin.password.changed`, plus owner-confirmed `[TEST] mpc-first-qa-01` inbox receipt.
- [x] **D10 · Daily digest scheduler live** · **2 Jan 2027**. `MPC_DAILY_ENABLED=true`; `daily.digest:2027-01-01` sent cleanly (`state='sent', attempts=1`, `19:15:18 IST`). Follow-up: verify tonight's `21:00 IST` cutoff (`daily.digest:2027-01-02`).
- [x] **Phase 3 DB migration & hardening** · **2 Jan 2027**. Applied `20270102000300_admin_updates.sql` (`6/6` indexes, `19/19` `mpc_admin_must_use_totp` restrictive policies, `admin_deliveries` in `supabase_realtime`, `anon` revoked all on `admin_deliveries`).
- [x] **O05 · Remaining OCR completed** · **2 Jan 2027**. `mpc-ocr-cron-worker` reached **`422/422` done** (`0` failed); B.Com Sem 1 Entrepreneurship Development (`2d70c4`, empty Gemini output) visually verified & saved as `admin_verified`.
- [x] **O07 · Syllabus extraction & reader UI (unlisted bugfixes recorded)** · **2 Jan 2027** (`458e2d0`, `3f4aed8`, `39b33bc`, `354c378`). Deployed `mpc-syllabus-cron-worker` (`unpdf` + R2, **`32/32` done**, `1,885`p, `2.90M` chars, `0` errors), fixed SSG build blockers (`paper_analysis` 404 + undefined `policies`/`hub`), added leak-filtered collapsible `<details>` Syllabus Reader + search, and added legacy non-Unicode Odia PDF font fallback (`Open Page X PDF`).
- [x] **Additional live bugs fixed (not in original TODO)** · **2 Jan 2027**:
  - `redirect: 'error'` unsupported in Cloudflare Workers (`compatibility_date = 2025-01-01`) → replaced with `redirect: 'manual'` across all 4 Worker modules (`19c0ae2`).
  - `Portfolio Notifications` Script Properties 50-row UI limit → removed expired `hour.2026122719` log key to add `MPC_RELAY_SECRET`.
  - PowerShell secret upload CRLF risk → added defensive `.trim()` on secret env vars (`8f8ddd0`).

Latest owner direction, 2 January 2027. Antigravity handles live testing and deployment. Reuse the existing Portfolio Notifications Apps Script with owner-only delivery, a separate MPC signing secret and a scoped handler. The local bundle supersedes the separate project plan. No live send or release. [Antigravity mail handoff](ANTIGRAVITY_MAIL_HANDOFF.md).

Admin access follow-up. The local test widget returns example.com without an action. The Vite adapter accepts that verified test response only with loopback UI and loopback Supabase. The current local configuration targets hosted Auth, so actual login and recovery remain blocked until a dedicated matching Turnstile pair is configured. No production change.

Local admin access now uses same-origin /api/access routes in Vite and the configured Worker in production. Login, recovery and password settings strip whitespace from email and password inputs. Existing passwords containing spaces require recovery. Vite reuses the Worker access handler with in-memory limits. It reads the private development allowlist or ADMIN_EMAIL server-side, uses no service role and skips delivery writes. Restarting Vite clears local counters. The current local Auth URL points to hosted Supabase. Use an isolated project for real sign-in and recovery tests. Check matching Turnstile action, hostname and recovery redirect before release. Run node scripts/test-local-admin-access.mjs and node scripts/test-access-pages.mjs with mocked providers.

Phase 3 local checkpoint, 2 January 2027. Portfolio-style recovery, required TOTP, backup selection, alert queue, 21:00 IST digest, Realtime dashboard, database indexes and optional Elasticsearch are implemented locally. No new hosted changes. Keep release gates open for staging, real delivery, search freshness and device history. Batch 4 remains on hold. [Tests, migration order and rollback](PHASE_3_ACCESS.md).

**Current priority · [Admin redesign batches](#admin-redesign-batches).** Owner review before the next batch. P0 safety checks still apply before release. Prepare a verified backup, protect scan versions, handle uncertain MFA, test OCR concurrency and check access controls. Keep existing papers, scans, syllabi and users intact.

## Ari handoff · 2 January 2027

Batches 0–2 are owner-approved. Batch 3 is locally reviewed and awaits owner approval. Keep Batch 4 on hold. Local Today reads rebuild attempts and confirmed deployments separately. Worker logging is local and the trusted Pages completion integration is pending.

On 2 January 2027 the owner requested a simpler student view. Keep Question Bank, Syllabus and Upload plus Search and Support. Remove course, syllabus and article suggestions from paper details. Preserve standalone URLs, study notes and previous-year papers. TypeScript, the 417-paper offline build, the Hindi AEC 2026 HTML check and the shared paper renderer check passed. No live changes.

On 2 January 2027 the owner authorised pending database changes. Supabase now has scan revision history, analysis review with ads off and publishing events. No Worker or frontend release, R2 operations or content edits. See [database verification](DB_VERIFICATION_20270102.md). S02 and S03 remain open.

This is the working checklist for the project. There are **46 main tasks** and **18 guide assignments** nested under C03. Each admin audit ID A01–A30 is mapped once. The original assessment counted three critical, twelve high, twelve medium and three low findings. P0–P5 indicate execution order. Original severity is preserved in the [admin audit](ADMIN_WORKFLOW_AUDIT.md).

| Level | Workstream | Tasks | Exit condition |
| --- | --- | ---: | --- |
| P0 | Safety | 5 | No lost scans, unverified access or overwritten corrections in regression tests |
| P1 | Management | 10 | Counts, approvals, search, schema and error states match persisted data |
| P2 | OCR and publishing | 10 | Reviewed exceptions and consistent public documents |
| P3 | Dashboard, sign-in and email | 10 | Admin workflows tested across devices and delivery failures handled |
| P4 | Student content and SEO | 6 | Source-backed content, review coverage and crawlable routes |
| P5 | Release and AdSense | 5 | Live tests pass and the owner targets are met |

Use [ ] for pending work. Add the word **Blocked** and a dependency to a task that cannot start. Mark [x] only with a date and test, commit or review reference. A partial implementation stays open until the acceptance check passes. Tasks in P3 and P4 may proceed in parallel where prerequisites permit.

## Baseline and changes since earlier audits

Read-only Supabase counts on **2 January 2027 at 10:10 IST**. Counts can change while jobs run.

| Measure | Earlier record | Latest evidence | Decision |
| --- | --- | --- | --- |
| Approved papers | 417 on 28 Dec | 422 of 426 total | Recompute coverage on the release date |
| Missing both HTML and OCR | 135 on 28 Dec | 3 papers, 5 scans | Check only genuine gaps before processing |
| OCR jobs | 242 done on 1 Jan at 18:39 | 419 done, 3 pending, 0 ongoing, 0 failed | 62 admin-verified records. Completion alone does not establish accuracy |
| Scans and duplicates | 791 scans on 28 Dec | 802 scans across all records, 0 approved papers without scans, 4 candidate duplicate groups | Flag and inspect. URL availability still needs checking |
| Syllabi | 32 approved on 28 Dec | 32 of 32 approved records marked extracted | Verify meaningful text and legacy Odia fallbacks |
| Analysis and ads | Previously local only | Schema applied, zero analyses and ads off | Review before publication |
| Site parity | 417/417 local snapshot comparisons passed in December | Current SSG and Worker use separate paper templates | Repeat O08, R01 and R03 on current code |

**Release maths.** At 422 approved papers, the 90% analysis target requires **380 published analyses**. The separate ad rule requires at least 800 characters and published analysis. Only 226 raw OCR strings measured at least 800 characters. The raw count is not an ad eligibility count. Keep short papers useful and ad-free without padding. Also require **15 or more reviewed guides** and a tested ad gate. These are owner targets, not Google rules.

**Implementation changes to verify.** The OCR cron now contains atomic claims, a conditional final save, provider stop checks and minimum cleaned lengths. Recheck failure paths and stale saves before closing the earlier issues. The current static generator again includes a generic scan fallback, placeholder author, an indexability-based ad script and a different navigation template. Preserve the newly added scan figures and syllabus reader when reconciling these changes. React routes alone do not establish crawler coverage.

### O05 follow-up queue

Requery each item before work. Skip rows already processed, verified or containing protected HTML.

- [English Major Core 1.3, British Poetry and Drama](https://mpcquestions.com/questions/ba-english-sem-2-major-core-1-3-british-poetry-drama-us-ii-eng-maj-1-3-semester-question-paper-2026-mpc-autonomous-college-764e84) · Semester 2 · 3 scans
- [English Core 1.7, British Prose and Addison](https://mpcquestions.com/questions/ba-english-sem-3-core-1-7-british-prose-ug-iii-eng-c-1-7-maj-mid-semester-question-paper-2026-mpc-autonomous-college-57e31d) · Semester 3 · 1 scan
- [English Core 1.6, Milton and Donne](https://mpcquestions.com/questions/ba-english-sem-3-core-1-6-british-poetry-ug-iii-eng-c-1-6-maj-mid-semester-question-paper-2026-mpc-autonomous-college-0ee0b5) · Semester 3 · 1 scan

## P0 · Protect data and admin access

Block affected releases until these checks pass. Start with S01, then S02 to S05.

### P0 verification record, 2 January 2027

**S01 refresh at 11:19 IST.** Two ordered read-only Supabase exports matched byte for byte and agreed with exact counts. Verified checksums and restored all three JSON files from `backups/s01-1798868987157.local` into private in-memory SQLite tables by ID. All rows round-tripped. Found 426 papers, 802 image rows, zero orphan images and zero structured questions. All 422 approved jobs were done. Rechecked both earlier January snapshots. The table reads were separate transactions.

**S02 storage precaution.** Of 772 distinct storage keys, 30 are each shared by two papers. Keep shared objects intact when replacing a scan. Test that both papers still open after replacement and rollback. On 2 January, scripts/test-shared-scans.mjs reproduced eight deletion failures before the fix. All ten cases then passed, plus a mock replay of all 30 shared keys using MPC_SCAN_INVENTORY pointing to the S01 paper_images.json. Local PostgreSQL 17.12 and Miniflare passed forced rollback and byte comparisons via scripts/test-s02-local.mjs. Hosted storage retention remains unverified. See [handoff](../HANDOFF.md). No deployment.

Run **node scripts/test-p0-safety.mjs** for the ten isolated regressions. These use mocks for Auth, storage, REST and the OCR provider. They do not contact production.

| ID | Evidence | Remaining release check |
| --- | --- | --- |
| S01 | Ignored backups/mpc-20270102-1e23b3d3.local has all three JSON files and checksums.json. Database byte counts and MD5 matched before and after transfer. Restored in memory to private SQLite tables by primary key. 426 papers, 802 image rows, 0 structured questions, 0 orphan scans. Approved queue at export had 421 done and 1 pending. | This covers rows only. Verify R2 object retention separately. Never rerun 20261231000000_ocr_cron_queue.sql as written. It drops a constraint and index and updates existing data. |
| S02 | Staging uses fresh keys. Mock missing file and RPC rejection kept the original object readable. DB migration applied. Worker remains local. | Local tests passed on 2 January. Verify full Supabase roles, browser flow and hosted storage separately after owner approval. |
| S03 | Lookup failure, inconsistent state, retry, enrolled and unenrolled cases and Worker role checks tested. | Local Chrome passed refresh, delayed success after cancellation, role revocation and expiry on 2 January via scripts/test-s03-browser.mjs with mocked Auth. Confirm hosted factor payloads separately. Live is_admin checks role without AAL. Verify DB enforcement for privileged direct calls separately before release. |
| S04 | Simulated two runners per case with one provider call. Success, manual correction, verified status, retry, quota, failed attempt and lost lease tested. | Test the PostgREST filters and stale reclaim against private PostgreSQL, including concurrent manual save and zero affected rows. |
| S05 | RLS enabled on six inspected tables. Public paper reads require approval. The site_settings read policy is unconditional. No matches across 753 built JS files for seven private key names and two available local values. | Verify public settings fields, restricted views, form and bridge permissions, storage routes and redacted logs. Existing permanent deletion routes remain outside this revision flow. |

The latest offline build uses 422 papers and 32 syllabi. Keep that output local. Rebuild from current live data before release.

- [x] **S01 · Backup and migration safety** (DB · Ops)
  Before implementation, export and verify fresh JSON snapshots of question_papers, paper_images and paper_questions under ignored backups/. Check row counts and restore privately. Inspect the old OCR queue migration for DROP CONSTRAINT before any rerun. Use additive changes only.
- [ ] **S02 · Scan replacement** (Backend · A01)
  Stage a new scan version, validate every page and switch the active revision atomically. Force an insert failure and confirm the previous scans still open. Retain both histories.
- [ ] **S03 · MFA unavailable** (Auth · A02)
  Distinguish unavailable, unenrolled, challenge required and verified. Block workspace and privileged actions on uncertain assurance. Reproduce the failed MFA lookup and verify a retry path.
- [ ] **S04 · Concurrent OCR edits** (Worker · A03)
  Retest the new atomic claim and conditional final save. Guard success, error, retry and stale recovery against lost claims. Race two workers and a human edit. Expect one provider invocation and no changes to verified or nonempty protected text.
- [ ] **S05 · Access and secret review** (Auth · Ops)
  Recheck the older audit against current v2 roles, admin RPCs, RLS, storage, WhatsApp bridge and form routes. Verify private fields stay private, logs are redacted, and no secrets are bundled. Resolve confirmed exposure before release. Do not assume every legacy finding is current.

## P1 · Make management actions reliable

Run after P0 in staging. Fix the read and write paths before relying on dashboard totals.

- [ ] **M01 · Approval inbox** (Backend · A04)
  Replace legacy courses and papers joins with v2 departments and ordered images. Use one source for counts and rows. Show errors separately from a real empty queue and never offer stale rows for approval.
- [ ] **M02 · Single approval** (Backend · A05)
  Require a confirmed pending-to-approved or pending-to-returned transition. A failed save must leave local state unchanged and invoke no webhook. Show saved, rebuild queued and live separately.
- [ ] **M03 · Bulk review** (Admin · A06)
  Confirm selected IDs and count. Return actual changed IDs, conflicts and failures. Two requested updates with zero matched rows must report zero successes.
- [ ] **M04 · Complete archive search** (Search · A07)
  Page and filter server-side. Open a unique paper beyond row 100 and preserve query, sort and scroll when returning. Test English, Odia, paper codes, semester and OCR terms, including cache refresh after edits.
- [x] **M05 · Analysis schema** (DB · A08) Applied on 2 January 2027. [Role and guard checks](DB_VERIFICATION_20270102.md).
  Stage the additive paper_analysis migration, mpc_analysis_queue and site_settings.ads_enabled with ads off. Test anonymous, student and admin reads, stale edits and similarity guard. Keep unrelated features and paper rendering working if analysis is unavailable.
- [ ] **M06 · Moderation policy** (Admin · A13)
  Show the current auto-approval setting next to intake counts, preview changes and record who changed it. Separate automated publication from manual verification.
- [ ] **M07 · Reported papers** (Support · A16)
  Return an explicit unavailable state and retry on a failed read. Reconcile status changes with persisted rows.
- [ ] **M08 · Provenance and file details** (Archive · A23)
  Display only real contributor data. Derive file format, scan count and size from image records. Remove assumed faculty credit and fixed PDF placeholders.
- [ ] **M09 · Programme setup** (Academics · A25)
  Handle a failed semester insert after department creation. Retry only missing semesters and verify no duplicate or orphan records.
- [ ] **M10 · Upload resilience** (Backend · Ops)
  Exercise scan ordering, type and size checks, challenge validation, rate limits, retries, interrupted uploads and duplicate submissions. Flag partial records and preserve existing files.

## P2 · Finish OCR and restore consistent publishing

Run OCR validation after S04. Publishing checks depend on M02 and M05. Editorial research can proceed in parallel.

- [ ] **O01 · OCR validation** (Worker · A09)
  Retest new finish-reason and cleaned-text guards with truncated, marker-only, blank and mixed multi-page responses. Reject partial output. Simulate 429, provider fallback, transient failure, two runners and stale claims. Preserve retries on quota deferral.
- [ ] **O02 · OCR monitor** (Admin · A10)
  Local pagination, full queue summary, refresh time, oldest upload ordering and search beyond 200 passed. Compare each status against live Supabase and distinguish job start from upload age before closing.
- [ ] **O03 · Retry history** (Worker · A17)
  Allow retries only from an eligible current state. Keep reason, actor, previous diagnostics, attempt count and new claim ID. Retest a stale retry.
- [ ] **O04 · Corrections** (Editorial · A15)
  Provide proposed OCR revisions with scan comparison, reviewer decision and version history. Preserve the original HTML and admin-verified record.
- [ ] **O05 · Remaining OCR** (Ops)
  Refresh the missing-text list first. Check the three English papers listed below against five scans. Use the existing queue in small throttled batches only for genuine gaps. Verify ordering, completeness and readable HTML. Record failures for review.
- [ ] **O06 · Content exceptions** (Editorial)
  Flag all four candidate duplicate groups without removal. Recheck Hindi AEC year 2024 vs 2026, Data Structure Q1b/Q2c/Q2d, repeated Software Engineering Section B, Plant Ecology duplicate page labels and Entrepreneurship PAGE echo. Save the decision and source for each.
- [ ] **O07 · Syllabus quality** (Academics)
  Inspect all approved syllabus records for readable extraction, correct department, semester and cohort. Check the new queue monitor, search, mobile reading and original PDF links. For legacy Odia fonts show a working PDF fallback and flag for transcription.
- [ ] **O08 · Shared paper rendering** (Frontend · Worker)
  Restore one renderer for SSG and Worker. Preserve real figures, alt text and OCR-only text after hydration. Replace generic fallback with factual scan count and related links. Keep thin pages indexable and ad-free. Use organization credit and truthful verification labels.
- [ ] **O09 · Publishing freshness** (Ops)
  After admin save, approval, OCR completion or analysis publication, trigger a deduplicated rebuild or revalidation. Verify cache refresh and the live URL. Surface a failed hook and allow a safe retry.
- [ ] **O10 · Media availability** (Ops)
  Run HEAD checks on the current R2 inventory. Report 404/410, timeouts, blocked requests and unknowns separately. Confirm flagged items against storage and preserve them for repair.

## P3 · Redesign the admin workspace and reporting

Start design while P1 runs. Connect screens only after their data contracts pass. Reliable event capture precedes scheduled mail.

- [ ] **D01 · Navigation** (Design · A19, A28, A29)
  Use one route registry for sidebar, drawer, breadcrumbs and active query tabs. Group Today, Inbox, Papers, Academics, Publishing, Reports and Settings. Preserve legacy links, distinguish courses from departments and use badges only for real work counts.
- [ ] **D02 · Overview and controls** (Design · A20, A22)
  Put actionable queues, oldest work and service health first. Replace fabricated metrics with timestamped counts or unavailable. Move ad settings and deployment controls out of paper review.
- [ ] **D03 · Paper review** (Design · A21)
  Load summaries first and full content on demand. Keep Scans, OCR, Analysis and History together. Preserve dirty edits, support Next item and retain inbox context.
- [ ] **D04 · Publishing workflow** (Editorial · A24)
  Give notices, docs and syllabi explicit draft, preview and publish actions. Show effective dates and approval identity. Replacing a published version must retain its history.
- [ ] **D05 · Support and donations** (Support · A18, A30)
  Separate draft, external mail client opened, provider accepted and resolved. Keep submitted donation claims distinct from verified receipts. Exclude payment references from email.
- [ ] **D06 · Responsive and accessible admin** (Design · A27)
  Verify keyboard focus, text alternatives, error states, touch targets, scan comparison and sticky decisions at 360, 390, 768, 1024 and 1440 px and 200% zoom. Preserve project fonts, container margins, branding and protected Support control.
- [ ] **D07 · Portfolio-style sign-in** (Auth · A12, A26)
  Keep MPC Supabase Auth, TOTP and role checks. Add server-side challenge, throttling, recovery cooldowns, explicit session expiry, device history and individual or all-other session revocation. Verify failed challenges, expired links and unsaved edits on timeout.
- [ ] **D08 · Audit trail** (Auth · A11)
  Capture authoritative privileged events and sign-in outcomes. Surface failed audit writes. Paginate history, redact private values, reconcile daily event counts and label unknown coverage.
- [ ] **D09 · Login and operational alerts** (Worker · A14)
  Use a separate MPC recipient and private relay configuration. Queue new-device, failure burst, lockout, recovery, MFA, session, takedown and job failure notices. Test deduplication, retries and failure visibility in an isolated inbox.
- [ ] **D10 · Daily report** (Worker · Reports)
  After D08–D09, generate a saved report per IST cutoff with preview, CSV, retry history and delivery status. Cover intake, OCR, editorial, support, security and system health. Test empty, busy, late, duplicate-trigger and provider-outage days. Proposed 21:00 IST schedule remains off until approved for activation.

## P4 · Improve student content, discovery and trust

Start guide writing now. Published analysis needs M05, reliable text and a verified syllabus match.

- [ ] **C01 · Evidence-based analysis** (Editorial)
  Draft only from the actual questions and linked syllabus. Include supported pattern, topic tags, units, preparation and approach hints. Avoid filler, invented attribution and unsupported units. Compare years only with two or more matching subject papers and working source links.
- [ ] **C02 · Review and coverage** (Editorial)
  Check source hash, reject near-duplicates, capture actual reviewer and date, and expose only published analysis. Track unique approved papers with published notes. Recalculate the 90% target on each run.
- [ ] **C03 · Guides** (Editorial)
  Assess the eight existing articles before writing more. Use the 18-item checklist below to close gaps. Each counted guide needs a genuine reviewer, date, primary sources, an original explanation or example and working links. Target at least 15 reviewed guides.
- [ ] **C04 · Discovery and policies** (SEO)
  Restore static course and semester hubs, editorial policy and copyright routes and sitemap entries. Ensure Articles, Calculator and Handbook are reachable from React, SSG, Worker and footer. Check homepage guides, About, contact and related links.
- [ ] **C05 · Search quality** (SEO)
  Verify www and HTTP redirects, apex canonicals, filters, noindex rules for private and empty utility states, non-placeholder titles, structured data, robots, split sitemaps, IndexNow, RSS and discovery feeds. Retain approved thin paper URLs.
- [ ] **C06 · Reader and performance** (Frontend)
  Test paper and syllabus viewers, PDF download, math, Hindi and Odia, loading and failure states. Check performance and layout stability on a low-end phone. Keep admin-only bundles away from student routes.

## P5 · Release and AdSense decision

Run against the current build and live deployment. Old snapshot successes do not close these checks.

- [ ] **R01 · Ads off by default** (Frontend · Ads)
  Reconcile the static head script with useAdEligibility and consent. Test ads disabled, invalid setting, withdrawn consent, client navigation and Auto ads. Permit only eligible article details, calculator and published-analysis papers with at least 800 characters. Test 799/800, draft, listing and thin cases. Preserve ads.txt.
- [ ] **R02 · Release checks** (Engineering)
  Run the five admin regression fixtures and OCR tests in staging. Run npx tsc --noEmit and npm run build with live public configuration and zero exit codes. Verify updated documentation and no private keys, backups or test data in output.
- [ ] **R03 · Public verification** (Ops · SEO)
  After authorised deployment, rerun audit-content.mjs and verify-seo-content.mjs. Compare approved slugs with local and deployed sitemaps. Check unique text or thin flag, internal links, source images, full Worker/SSG equality and 12 cross-department public samples.
- [ ] **R04 · Search Console** (SEO)
  Inspect the nine named paper URLs in the AdSense audit. Check live canonical and readable text, submit the clean sitemap and inspect the top ten current course hubs. Track impressions and clicks weekly.
- [ ] **R05 · Reapplication** (Owner)
  Record the current approved denominator, published coverage, reviewed-guide count and ad gate results. Reapply only after all target checks pass and outstanding blockers are closed. This is a project decision, not an approval guarantee.

## C03 · Editorial checklist

These are assignments. The guide counts only after human review, attribution, source verification and publication. Reuse an existing guide where it fully covers the topic. Count a published URL once. See [editorial checklist](EDITORIAL_BACKLOG.md) for the review policy.

- [ ] **G01 · Calculate SGPA from an anonymised mark sheet**
  Cite college regulations for the applicable programme and grading table.
- [ ] **G02 · Reconcile CGPA across semesters**
  Cite programme credit framework and official result legend.
- [ ] **G03 · Read a revised mid-semester timetable**
  Cite original and revised Controller of Examinations notices.
- [ ] **G04 · Distinguish sessional and mid-semester exams**
  Cite department assessment notice and academic regulations.
- [ ] **G05 · Apply for re-addition**
  Cite examination section notification, deadline and fee circular.
- [ ] **G06 · Request a copy of an evaluated script**
  Cite exam office procedure and current application form.
- [ ] **G07 · Match major and minor course codes**
  Cite uG course catalogue and semester syllabus.
- [ ] **G08 · Choose a multidisciplinary course**
  Cite college subject combination matrix and current admission notice.
- [ ] **G09 · Understand repeat and improvement exams**
  Cite cohort rules and current exam form-fill notice.
- [ ] **G10 · Prepare for MCA Computer Networks**
  Cite mCA syllabus and dated college-issued CN papers.
- [ ] **G11 · Revise MCA Data Warehousing**
  Cite mCA syllabus and original assessment papers.
- [ ] **G12 · Compare BCA data structure question types**
  Cite bCA syllabus and two dated papers with matching course codes.
- [ ] **G13 · Plan operating systems revision**
  Cite bCA OS syllabus and original question paper.
- [ ] **G14 · Compare Java assessment objectives**
  Cite bCA Java syllabus and examination scheme.
- [ ] **G15 · Verify a Hindi AEC exam session**
  Cite aEC syllabus, original exam cover and signed schedule.
- [ ] **G16 · Check practical marks and viva components**
  Cite programme practical scheme and department practical timetable.
- [ ] **G17 · Locate the correct hostel fee schedule**
  Cite hostel admission circular and official fee table.
- [ ] **G18 · Interpret scholarship deadlines**
  Cite college nodal officer notice and relevant government scheme notification.

## Source index and operating rules

- [Admin workflow](ADMIN_WORKFLOW_AUDIT.md) provides issue evidence, test fixtures, Portfolio comparison and report requirements. [Routing](ROUTING_AND_ADMIN_GUIDE.md) and [UI](UI_DESIGN_SYSTEM.md) define implementation constraints.
- [OCR review](OCR_REVIEW_2027-01-01.md), [upload pipeline](UPLOAD_PIPELINE.md) and [OCR production spec](../OCR_PRODUCTION_SPEC.md) inform the queue tests. The current Supabase queue and Worker supersede old D1 examples. Run data tools read-only by default with resumable batches and checkpoints.
- [AdSense findings](ADSENSE_AUDIT_RESULTS.md), [editorial backlog](EDITORIAL_BACKLOG.md), [SEO growth plan](SEO_GROWTH_ROADMAP.md) and [discovery guide](SEO_AND_LLM_DISCOVERY.md) provide the inspection URLs, editorial sources and SEO tests. Use the current approved set rather than historical URL counts.
- [Schema](ARCHITECTURE_AND_DATABASE.md), [security](SECURITY_AND_WAF.md) and [hybrid search](HYBRID_SEARCH_ENGINE.md) constrain data access, uploads and ranking. Keep secrets server-side. Supabase handles data and identity. Cloudflare Workers handle processing, R2, webhooks and mail.
- [Original audit](../AUDIT_REPORT.md) is a historical checklist. Reproduce older issues before opening new work. No destructive cleanup, mass noindex, unrelated competitive exam rebuild or change to the protected Support control. [Motion notes](design-notes.md) apply only to promotional assets.
- [Repository rules](../AGENTS.md), [README](../README.md) and [changelog](../CHANGELOG.md) remain the project references. Log verified outcomes and update affected specifications as work lands.

## OCR visibility, 2 January 2027

All 422 approved records now have text. The earlier three-item O05 list is historical. Keep scan completeness review open. O08 now passes full offline document parity. Hydration and live delivery remain open. See [results](OCR_REVIEW_2027-01-01.md#ocr-visibility-follow-up-2-january-2027).


## Phase recheck · 2 January 2027

Local verification on 2 January 2027 restored shared paper HTML and removed unconditional ad scripts. The offline build matched 422 approved URLs, 422 transcriptions and 422 identical Worker responses. All 422 remain thin in the no-analysis fixture. The OCR monitor searches beyond 200 records. No release or data changes.

- P2 remains open for scan completeness, job history, hydrated pages and live delivery. [Audit](ADSENSE_AUDIT_RESULTS.md).
- P3 remains open for dashboard completion tracking, archive workspace, alerts and reporting. Batches 0–2 previously approved. Batch 3 awaits explicit review. Only the overlapping OCR log item in Batch 4 was covered in O02.
- P4 remains open for analysis publication and reviewed guides. Eight article URLs alone cannot meet the 15-guide target.

## Admin redesign batches

Owner sequence from the pasted redesign brief. This is the single tracker. D01, D02, M04 and R01 cover more than the Batch 0 checks and remain open until their full acceptance criteria pass. S02 still requires separate database and real test bucket verification with approval.

### Batch 0 · Owner approved

Local checks on 2 January 2027 with [test-admin-batch0.mjs](../scripts/test-admin-batch0.mjs). Auth and HTTP responses are synthetic. No hosted data, migration or deployment. Replay after an offline build with Chrome and playwright-core in scratch/s03-lab.

- [x] Sidebar and drawer · 2 January, Chrome test. Path-only NavLink matching selected siblings. Configured base, default tabs, explicit query tabs and legacy routes now select a single link.
- [x] Archive · 2 January, Chrome test. Replaced the page-one 100-row read and local slicing with approved-only PostgREST exact counts, ordered 25-row ranges and server filters. Fixture checked 422 records, 141 course matches, row 141 on page six, code, Odia OCR request, empty, error and direct edit. All courses no longer shows a paper count. Production count unknown.
- [x] Upload · 2 January, Papers screenshots. Removed extra text plus next to the icon.
- [x] Breadcrumb · 2 January, 33 local routing variants. Replaced literal /admin checks with navigation labels. Phone header uses current page name.
- [x] Service health · 2 January, header screenshot and source review. Hardcoded nominal claims replaced with Not checked.
- [ ] R01 wording · Owner decision before ads. ManageDonations loads the saved tagline. Local default in donationService says Zero paywalls. Zero ads could not be confirmed locally. No production read or copy change.
- [x] Owner approved Batch 0 screenshots in chat on 2 January 2027 and requested Batch 1. [Papers desktop](admin-batch-0/papers-1440.png), [phone](admin-batch-0/papers-390.png), [Settings desktop](admin-batch-0/settings-1440.png), [drawer](admin-batch-0/settings-390.png), [Content desktop](admin-batch-0/content-1440.png), [drawer](admin-batch-0/content-390.png).

Chrome checked archive overflow at 360, 390, 768, 1024 and 1440 px, CSS zoom 200%, keyboard search, focus and drawer activation. Existing wide table scrolls horizontally. Mobile cards belong to Batch 4. Route checks cover shell selection and breadcrumbs, with several unrelated child screens stubbed. TypeScript and offline build passed. No release claim.

### Working rules
- Local or staging only. No deploy, migration or production change without owner approval.
- Redesign does not change data behaviour. Data fixes get their own commits.
- One batch at a time: screenshots at 1440 and 390 px, tests, then owner review.
- Keep every old admin link and query tab working.
- S02 stays open until the real database and R2 test passes. Do not ship its code without its migration.

### Batch 1 · Design scheme

Local review on 2 January 2027. Evidence in [the Chrome fixture](../scripts/test-admin-batch0.mjs) and [the UI specification](UI_DESIGN_SYSTEM.md#admin-design-scheme). All data shown is synthetic.
- [x] Tokens in one file: canvas #F7F7F4, surface white, border #D9DEE5, existing dark ink and blue primary.
- [x] Status colours, always with text and icon: Done green, Pending amber, Failed red, Running blue, Unknown grey.
- [x] Fonts: Plus Jakarta Sans for UI, Newsreader for editorial titles, JetBrains Mono only for codes and numbers, Noto Sans Oriya for Odia.
- [x] Sentence case everywhere. Remove all-caps mono buttons and headings.
- [x] Spacing scale 4, 8, 12, 16, 24, 32. One radius for cards, one for controls.
- [x] Shared components: Button (primary, secondary, quiet, danger), Input, Select, Tabs, Table, Badge, Card, Dialog, Toast, Skeleton, EmptyState, ErrorState.

Local scope covers the shared components, admin shell, archive, hub tabs, job and record badges, forms and static labels. Existing specialist screens still use some local utilities. Tested the archive at 360, 390, 768, 1024 and 1440 px and 200% CSS zoom. Checked keyboard focus and activation, 33 routes, job badges, default states, mobile drawer and the four action variants. No live integration. The existing table scroll and duplicate section navigation stay until the scheduled layout batches.

- [x] Owner approved Batch 1 in chat on 2 January 2027 and requested Batch 2 locally. [Desktop](admin-batch-1/papers-1440.png), [mobile](admin-batch-1/papers-390.png), [job badges](admin-batch-1/status-1440.png), [settings](admin-batch-1/settings-phone.png), [content](admin-batch-1/content-phone.png).

### Batch 2: Navigation [D01, D06]
- [x] One sidebar: Today, Inbox, Papers, Academics, Publishing, Reports, Settings.
- [x] Remove the duplicate top tab bar and the dark third-level button row.
- [x] Remove group numbers (1 to 5) and wrapping group headings.
- [x] Badges show real pending work only, not the number of menu items.
- [x] Sub-pages use one light tab style; the active tab is clearly marked.
- [x] Phone: drawer menu, current page title in header.
- [x] Header: search, session timer, profile menu (Student view and Logout inside).

Local fixtures cover 34 route variants, browser history, search, keyboard focus, profile actions and missing or zero pending counts. The Inbox badge counts pending uploads only. Reports opens donation submissions.

- [x] Owner approved Batch 2 and requested local Batch 3. [Desktop](admin-batch-2/papers-1440.png), [phone](admin-batch-2/papers-390.png), [drawer](admin-batch-2/drawer-390.png), [profile](admin-batch-2/profile-1440.png).

### Batch 3: Today screen [D02]
- [x] Replace the large hero card with a compact title row and "Add paper".
- [x] "Needs attention" list first, oldest item on top, one action per row.
- [x] Counts are clickable and open the same filtered list.
- [x] OCR and syllabus cards use recorded job updates and link to their queues. Publishing links to review and reports the last published save.
- [x] Local publishing history handles missing, queued, failed reads and confirmed deployment events separately.
- [ ] Deploy hook logging and verify trusted Pages completion events against live URLs. Event storage is live.
- [x] Security feed: group repeated login successes; show failures and sensitive actions first.

2 January local recheck passed for S01 safety checks, isolated S02 and M05 tests, six auth scenarios, 34 admin route variants, TypeScript and the offline build. Snapshot checks covered 422 approved papers in both static and Worker output, 799 scans and 62 unchanged verified records. The four rejected owner test uploads are excluded and untouched.

- [ ] Owner review before Batch 4 or merge. [Today desktop](admin-batch-3/today-verified-1440.png), [mobile](admin-batch-3/today-verified-390.png), [student desktop](admin-batch-3/student-1440.png), [student mobile](admin-batch-3/student-390.png).

### Batch 4: Tables and paper workspace [D03, M04]
- [ ] Row click opens the paper. Keep View visible; move Delete into a "more" menu.
- [ ] Apply the same rule to syllabus rows.
- [ ] Sticky table header, filters kept in the URL, Back restores page and scroll.
- [ ] Paper detail tabs: Details, Scans, OCR, Analysis, History.
- [ ] OCR review: scan on the left, text on the right, Next button.
- [ ] Phone: rows become compact cards.
- [x] OCR log: shorten the long slug to the paper title; label the model breakdown "Recent 200 only". [O02]

### Batch 5: Micro interactions
- [ ] Hover and focus feedback: 120 to 150 ms.
- [ ] Dialog and drawer: 180 to 220 ms; Escape closes and focus returns.
- [ ] Save button states: Save, Saving, Saved, Failed with Retry. Block double click.
- [ ] Skeletons while loading; keep old data visible and marked during refresh.
- [ ] Toast only after the server confirms.
- [ ] Copy buttons show "Copied".
- [ ] Unsaved-change marker and a Stay / Discard warning.
- [ ] Respect reduced motion.

### Batch 6: Safe operations
- [ ] No success message unless the server returns the changed rows. [M02]
- [ ] Bulk approve: checkboxes, preview, then changed / conflict / failed results. [M03]
- [ ] Delete dialog names the record and says what stays and what goes. Default focus on Cancel.
- [ ] Punchline delete, QR replace and UPI change need confirmation and an audit entry.
- [ ] Stale save is blocked; show both versions. [S04]
- [ ] Failed save keeps the typed text.
- [ ] Unclear MFA status keeps the workspace closed. [S03]
- [ ] Error and empty states look different: "Could not load" is never shown as 0.

### Final check for every batch
- [ ] Widths 360, 390, 768, 1024, 1440 and 200% zoom.
- [ ] Keyboard-only use works; touch targets about 44 px.
- [ ] Old links open the right screen.
- [ ] Type check and build pass.
- [ ] Owner approves screenshots before merge.

2 January 2027. Local relay templates include HTML and plain text, IST event times and next steps. For configured admins, rejected login challenges are grouped per email per 15-minute window. Password failures notify on attempts 1, 3 and 5 per address and account window. Local Vite skips delivery writes. Run node scripts/test-mail-templates.mjs for previews. Automatic delivery is still pending. One owner-requested [TEST] preview was sent manually through Gmail and verified in Sent at 5:56 PM IST. Do not resend. Inbox receipt and automated relay delivery remain unverified. No deployment. Merge the MPC handler into Portfolio Notifications before activating new Worker events.
