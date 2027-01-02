# MPC Questions admin workflow audit

1 January 2027 · Review of the local working tree and read-only live database aggregates

**Decision for the next release** Protect scan history, sign-in state and human corrections first. Then fix moderation and search before replacing the workspace shell. Keep student-facing branding and routes intact.

| Priority | Findings | Release decision |
| --- | ---: | --- |
| Critical | 3 | Block rollout of the affected flow until its safety test passes |
| High | 12 | Resolve before relying on the redesigned workflow or scheduled report |
| Medium | 12 | Include in the relevant screen or service rebuild |
| Low | 3 | Resolve during consistency review |

Severity measures potential impact and likelihood. It does not identify a confirmed compromise or lost data. This is an audit and design record. No application change, migration, message, scheduled job or production login was performed.

## What the system showed

At **18:39 IST on 1 January 2027**, Supabase returned 422 approved papers, zero pending submissions, 242 OCR jobs done, 180 pending and zero failed. Auto-approval was on. There were zero open paper reports, zero contact submissions, seven donation confirmations and 136 admin audit rows including five recorded in the preceding 24 hours. Donation confirmations do not establish payments. OCR job completion does not establish verification. These figures are a point-in-time sample, not a daily report. The [earlier OCR review](OCR_REVIEW_2027-01-01.md) recorded 241 completed jobs at 18:31 IST.

The live public schema included departments, question_papers and admin_audit_logs. It did not list courses, papers, paper_analysis, mpc_analysis_queue or site_settings.ads_enabled. Local code can be ahead of deployment. No authenticated production screens, provider dashboards, inboxes, live login attempts or browser screenshots were used. Layout and accessibility findings come from component inspection. Confirm visual behaviour and breakpoint fit with a staging administrator before sign-off.

### Isolated checks

The audit ran the current TypeScript functions in memory with fake storage, database and webhook adapters. No real student record was modified. The checks below describe the old behaviour to turn into regression tests.

| Input | Observed | Passing result |
| --- | --- | --- |
| Failed pending query with one local fixture | Returned the local item | Explicit fetch error, no actionable stale row |
| Rejected single update | Local status became approved, result was null, webhook called once | No state change or webhook, visible failure |
| Bulk request for two IDs with zero updated rows | Reported two approvals | Zero confirmed, two unresolved |
| 422 synthetic papers | getQuestions returned 100 | Every row reachable through server pages |
| MFA assurance lookup throws | isMfaEnforced returned false | Access remains pending until a conclusive result |

### Issue register

File names refer to src/pages/admin or src/services unless qualified. Line numbers identify the reviewed working copy. IDs are stable for implementation tickets. A03 and A09 refer to the separate OCR mock record.

| ID | Severity | Finding and evidence | Change and acceptance check |
| --- | --- | --- | --- |
| A01 | Critical | **Replacing scans can leave a paper without images**. questionPaperService.ts 873–903 clears all image links before inserting replacements. A failed insert can leave no live set. | Keep the old version active. Stage and validate the new ordered scans, switch the active revision atomically and retain history. Inject a failed insert and verify the old viewer still works. |
| A02 | Critical | **Uncertain MFA can be treated as unnecessary**. mfaService.ts 29–69 ignores returned lookup errors and returns false on exception. AdminLayout.tsx 299–338, 445–469 can proceed. Mock lookup failure reproduced. | Represent required, satisfied, unenrolled and unavailable separately. On unavailable block workspace activation and offer retry. Verify privileged operations also enforce the required assurance on the server. |
| A03 | Critical | **An OCR job can replace a newer human correction**. The Jan 1 OCR review reproduced a stale final PATCH after an editor saved verified content. See the linked regression record. | Claim a revision once. Require claim ownership, unchanged source, eligible status and empty destination on final write. A raced edit must remain intact. |
| A04 | High | **Real moderation rows can disappear**. uploadService.ts 381–428 embeds courses and papers, absent from the live public schema. Both failed and empty queries fall through to a local list. AdminLayout.tsx 86 independently counts that list. | Read departments and ordered paper_images with v2 columns. Use one authoritative queue for all badges. Test error, empty and nonempty separately. |
| A05 | High | **A failed approval can look successful**. uploadService.ts 434–472 catches write failures, changes local state and calls the webhook. Dashboard.tsx 92–105 claims publication and cache purge. PendingUploads.tsx 158–164 also announces success. | Require a returned row with the expected prior status. On error keep it pending. Track saved, rebuild queued and live separately. Never call a success webhook on failure. |
| A06 | High | **Bulk approval reports requested IDs as successes**. PendingUploads.tsx 112–125, 586–616 confirms the full list. uploadService.ts 478–503 filters only by IDs and returns ids.length. A mock zero-row response returned two approvals. | Use explicit selection, show affected rows and count, update pending rows only, return changed IDs and show conflicts separately. Retry only failed items. |
| A07 | High | **Paper search covers only the first batch**. ManagePapers.tsx 53–69, 141–148, 526, 623–630 slices a client array. questionPaperService.ts 394–421 requests page 1 of 100. A 422-record fixture returned 100. | Move search, filters, ordering and pagination to the data query. Test a unique code outside the first hundred. Preserve URL state and support direct edit by ID. |
| A08 | High | **Paper analysis screen lacks its database contract**. Review.tsx 14–18 requests mpc_analysis_queue, paper_analysis and site_settings.ads_enabled together. All three were absent in the live public schema. One error blocks the whole load. | Stage the additive migration and test permissions first. Feature-gate the unavailable panel, keep unrelated settings usable, and default ads off. |
| A09 | High | **OCR completion can include empty or partial text**. Prior isolated cron tests marked a marker-only page and a truncated response done. Parallel invocations also processed one item twice. | Validate provider completion and cleaned content per page. Route partial results to review. Single-claim test must yield one provider call. |
| A10 | High | **OCR filters miss older work**. OcrMonitorPage.tsx 109–119, 184–210 caps detail rows at the latest 200, then searches and aggregates those rows. The summary view covers the full queue. | Use server filters, accurate totals and independent aggregation. Demonstrate access to the oldest pending item and reconcile tab totals with the summary. |
| A11 | High | **Security history cannot support reliable reporting yet**. auditService.ts 59–87 constructs events in the browser and ignores returned insert errors. SecuritySettings.tsx 403 describes immutable logs. Login failures may lack a session. | Write authoritative events from trusted server or Auth sources, surface recording failures, restrict access and reconcile totals. Do not present missing coverage as zero. |
| A12 | High | **Lockout and session copy overstates what the UI proves**. AdminLayout.tsx 398–429, 1074 and lib/rateLimit.ts 66–104 track failure limits locally. useAdminSession.ts uses browser activity. Password recovery checks Turnstile but normal login sends only email and password. | Implement server-enforced throttling and challenge checks. Verify session expiry and revocation. Confirm existing hosted Auth controls before describing the guarantee. |
| A13 | High | **Automatic publication is easy to overlook**. Live auto_approve_uploads was true. uploadService.ts 211–223 approves admin or auto-approved uploads. An empty queue cannot establish manual review. | Display the current moderation mode beside intake counts. Preview the effect before any change. Log changes and distinguish automated publication from human verification. |
| A14 | High | **Operational email and scheduled reporting are missing from the reviewed MPC path**. worker.js 2219–2228 records a health ping. The OCR cron processes papers. No matching public notification queue or daily report store was found. External services were not inspected. | Implement the event, delivery and report requirements below with a private dry run and independent delivery status. Keep alerts and reports off until explicitly enabled. |
| A15 | High | **OCR correction has no safe revision path**. ManagePapers.tsx 586–592 links to Edit & Verify, but AdminPaperQuestionsEditor.tsx 248–254 disables saving when HTML exists or the record is admin verified. This guard protects the original. | Retain the guard. Provide a separate proposed revision, scan comparison, reviewer decision and version history. Never overwrite verified text. |
| A16 | Medium | **Issue reports can appear empty after an error**. issueReportService.ts 88–112 returns an empty array on error. ManageReports.tsx expects a thrown failure. | Render unavailable with retry. Show a clear queue only after a successful empty read. |
| A17 | Medium | **OCR retry can erase useful diagnostics**. OcrMonitorPage.tsx 213–231 resets attempts and clears errors by ID. A stale screen may requeue a changed item. | Preserve attempt history, require an eligible current state and reason, and log the actor and returned job ID. |
| A18 | Medium | **Contact replies and delivery are conflated**. ManageContacts.tsx 161–188 opens mailto separately from recordContactReply. contactService.ts 132–156 sets resolved and replied_at without a delivery receipt. | Separate draft, opened externally, manually confirmed, provider accepted and resolved. Never count a mail client launch as a sent email. |
| A19 | Medium | **Workspace navigation repeats and loses location**. AdminLayout.tsx 565–641, 659–677, 1245–1247, 1371, 1454–1476 combines sidebar, drawer and top switcher. Path-only checks miss query tabs. Breadcrumbs assume a literal admin prefix. | Generate active states and breadcrumbs from one route registry including query parameters. Test reload, Back and deep links under the configured base. |
| A20 | Medium | **Global controls sit beside editorial actions**. Review.tsx 45–53 places sitewide ads and rebuild controls beside a long paper selector. AdminSettingsHub.tsx 13–18 groups messages, reports and donations inside settings. | Separate operations, publishing and configuration. Give frequent tasks direct destinations and require appropriate permission for global changes. |
| A21 | Medium | **Review loads complete records before selection**. Review.tsx 15, 51–57 requests all source text and analyses, then uses a single select. Changing selection can discard an unsaved edit. | Load paged summaries first, fetch full detail on demand and protect dirty changes on selection or navigation. |
| A22 | Medium | **Dashboard metrics can substitute arbitrary values**. Dashboard.tsx 54–60, 244–250, 450, 463, 502 uses fallback counts including 4, 6 and 3. Inquiry and audit errors can look like no work. | Show last refreshed time, source status and unavailable values. Test partial service failure without invented counts. |
| A23 | Medium | **Submission attribution may be misleading**. ManagePapers.tsx 111, 361 supplies Exam Cell / Faculty by default even with no contributor input. uploadService.ts 416–417 fabricates a PDF filename and fixed size for scans. | Use recorded provenance or unknown. Derive formats, counts and size from stored images. Never imply faculty authorship without evidence. |
| A24 | Medium | **Publishing defaults deserve a review step**. ManageNotices.tsx 52, 102 defaults to published. ManageSyllabus.tsx 83, 195 defaults to approved. ManageDocs.tsx 68, 119 defaults new sections to published. | Separate Save draft, Preview and Publish. Display visibility, schedule and approver. Preserve current live content until explicitly replaced. |
| A25 | Medium | **Programme creation can partially succeed**. adminAcademicService.ts 175–206 inserts a department and then semesters without checking the second result. | Show a partial-state warning and provide a safe reconciliation action. Test that a retry creates no duplicate semesters. |
| A26 | Medium | **Device and audit screens offer limited investigation**. SecuritySettings.tsx 145–160, 231, 507–527 uses the latest 100 events, current browser details and sign-out-others. | Add server-paged history and a list of real sessions with last activity, current device, single-session revocation and sign-out-others feedback. |
| A27 | Medium | **Small row controls and wide tables risk mobile errors**. ManagePapers.tsx 512–526, 582–609 uses a scrolling table and 28 px icon controls. ManageDonations.tsx 375–420 also uses a wide table. Visual risk inferred from source. | Use compact mobile rows, labelled action menus and a separate detail page. Test touch, keyboard, accessible names and focus restoration. |
| A28 | Low | **Different dashboard labels lead to the same list**. Dashboard.tsx 440–465 and config/routes.ts 99–100 send Departments and Courses to the same destination. | Use one programme entry or provide distinct prefiltered views. |
| A29 | Low | **The shell mixes navigation counts and work counts**. AdminLayout.tsx 1262–1264 shows the number of section links in a chip while individual badges show work items. | Reserve numeric badges for actionable counts. Give each a readable label. |
| A30 | Low | **Submission states make the interface harder to scan**. ManageDonations.tsx 356–419 pairs a Submitted label with a check icon and certificate language. This is not evidence of receipt. | Label claims as submitted. Keep verified totals separate and omit payment references from email. |

## Dashboard redesign brief

The first screen should answer three questions in order. What needs action, which job is blocked, and what happened since the last visit?

| Destination | Main action and content | Current entry points to preserve |
| --- | --- | --- |
| Today | Resume a task, review exceptions and open today's activity | Overview |
| Inbox | Review submissions, reported scans, contact requests and takedowns in distinct queues | Uploads, Settings contacts and reports |
| Papers | Find a paper, inspect its scans, manage OCR, review analysis and view revision history | Papers, questions editor, OCR logs, Content review |
| Academics | Manage programmes, semester coverage and syllabus versions | Departments and Content syllabus |
| Publishing | Prepare notices, handbook entries and guides. Preview and check deployment | Content notices and docs, current article catalogue |
| Reports | Daily history, failed jobs, delivery attempts, export and donation confirmations | Donation confirmations, proposed operations reports |
| Settings | Moderation defaults, maintenance, ad eligibility, notification preferences and security | General, security, donation settings and global controls currently inside Review |

**Layout.** Use a single desktop sidebar and a compact header with contextual breadcrumb, search, primary action and profile menu. Put sign-out in the profile menu and in the mobile drawer. Do not duplicate every destination in a second tab bar. Collapse navigation into a drawer on narrow screens. Keep the project's container widths, padding, locally hosted fonts, neutral background, white surfaces and thin borders. Keep the public Support control unchanged.

**Today.** Show pending moderation, failed or overdue OCR, unresolved issues and delivery failures as links to matching filters. Directly below, show the oldest actionable tasks with reason, age, owner and next action. Keep daily activity and system status secondary. Use counts with an explicit time and coverage. An unavailable source gets retry and the last known timestamp. Never display a successful empty state for a failed request.

**Review flow.** Start with the inbox, open a scan beside its metadata, inspect every page, flag duplicates and correct labels, then approve or return with a reason. Keep a separate publication outcome. Offer Next item while retaining filters, sort order and scroll position. On mobile, switch between Scan and Details and keep the primary decision visible. Do not silently select the whole queue. Do not allow destructive actions as a default bulk option.

**Paper detail.** Use one stable URL per paper. Provide tabs for Scans, OCR, Analysis and History. Separate publication, extraction, human review and deployment states. Allow proposed corrections with before-and-after comparison. Restore from retained revisions only through a new reviewed revision. Keep media and protected OCR intact.

**Accessibility and states.** Use visible text for errors and status, keyboard navigation, descriptive labels, 44 px touch targets where practical and focus return after dialogs. Test 360, 390, 768, 1024 and 1440 px, 200% zoom, offline recovery, an expired session with unsaved work and a two-admin conflict. These tests are pending.

## Portfolio reference and MPC login requirements

The reference was read from the sibling Projects/Portfolio repository. The behaviour below comes from source inspection. Delivery and hosting settings were not tested. Reuse the workflow while keeping Supabase Auth and RLS for MPC and Cloudflare Workers for server-side operations. Do not share the Portfolio owner account, cookies, secrets, email endpoints or database.

| Portfolio evidence | Required MPC behaviour |
| --- | --- |
| server/auth.mjs 21–67 verifies the owner, challenges sign-in, limits attempts, records failed bursts and distinguishes new devices | Retain authorised MPC admin accounts and TOTP. Check the challenge and rate limits on a trusted path, issue generic errors, require positive role and assurance results before rendering privileged content. Verify enforcement on every supported sign-in path. |
| server/auth.mjs 13–19, 69–110 scopes a secure HttpOnly cookie, checks expiry and request authenticity, rotates sessions after 15 minutes and uses a 30-minute idle window with a seven-day absolute limit | Retain the 30-minute inactivity experience. Propose a seven-day maximum only after owner review. Show devices and last activity, support revocation and reauthentication for sensitive settings. Document how the chosen session model preserves existing Supabase RLS before switching browser storage. |
| server/auth.mjs 26–41, 69–87 handles recovery links, expiry, cooldown and revocation | Keep Supabase recovery and current reset route. Test replacement, expiry and reuse. Send a separate security alert on completion and invalidate other sessions. Never put recovery links in a digest. |
| server/events.mjs 9–23, 36–81 records events, signs relay requests and retries deliveries. apps-script/Code.gs validates requests and uses MailApp | Use a separate MPC delivery queue with unique event keys and a private, server-configured recipient. Use a dedicated relay configuration. Keep a delivery log with redacted errors and a manual retry control. |
| cron/worker.mjs and server/events.mjs 82–100 use an IST clock, a configurable 21:00 default, day-based deduplication and mostly rolling 24-hour metrics | Generate an MPC-specific report every day. Preserve its reporting window and send state even when the admin device is offline. Do not copy Portfolio lead fields or cleanup routines. |

### Proposed login and notification sequence

1. Show one focused sign-in form. Offer password recovery, submission progress, accessible challenge feedback and a clear cooldown. Never expose the configured owner address.
2. After password acceptance, check active admin membership and TOTP status. Keep pending sign-in separate from an authenticated session. A cancelled or expired challenge returns to sign-in. On service failure show a retry state.
3. Only after all checks succeed, record the actor, time, coarse device context and result. Display the requested safe admin route. Distinguish pending MFA from a successful login in email and audit history.
4. Provide a Security screen for active sessions, MFA management, password reset, sign-out on other devices and searchable history. Limit the ability to change alert recipients or disable security controls. Confirm those changes with step-up verification.

| Event class | Proposed delivery | Action in email |
| --- | --- | --- |
| New device, failed-login burst, lockout, password or MFA change, session revocation | Immediate. Group repeated failures by account and window | Review security activity through authenticated navigation |
| Routine successful sign-in | Immediate by default, configurable digest | Review time and device |
| Takedown request, repeated OCR failures, rebuild failure, unsent report | Immediate with duplicate suppression | Open the affected queue |
| Uploads, approvals, corrections, completed OCR, guides, notices and confirmations | Daily totals | Open filtered work lists |

Use a durable event record, unique delivery key, short processing lease, retry with backoff and a failed-delivery queue after five attempts. Preserve retry history. Separate generation, provider acceptance and confirmed delivery. A provider accepting a message is not evidence it arrived. If the relay fails, surface the warning in the dashboard. Keep raw messages, full IP addresses, tokens, student names, scans and payment references out of email.

## Daily report contract

**Proposed default** 21:00 Asia/Kolkata, configurable to match the owner's preference. This is a proposal derived from Portfolio. No automation was activated.

- Use a fixed interval from the previous scheduled cutoff inclusive to today's cutoff exclusive. Late runs keep the original window. Record the timezone, cutoff, generation time and data coverage. Do not call this a midnight-to-midnight report.
- Use one key per site, report type and cutoff. Save the report before delivery. Retries reuse the saved report and delivery key. A manual regeneration creates an identified revision without sending automatically.
- Distinguish changes within the interval from queue sizes at the cutoff. Do not infer approval events, past queue states or sign-in failures from today's totals. Capture state transitions or snapshots before claiming historical coverage. Mark gaps as unavailable.
- Provide report history, HTML preview, an aggregate CSV export and delivery status. Show the next three actions with links to the relevant filtered admin queues.

| Section | Flow during interval | State at cutoff |
| --- | --- | --- |
| Intake and publication | Received, manually approved, auto-approved, returned, corrected | Pending and oldest waiting time |
| OCR | Papers and pages processed, retries, failures, quota pauses, manual revisions | Missing text, pending, ongoing, failed, oldest retry |
| Editorial | Analyses reviewed and published, guide updates, syllabus and notice changes | Coverage over approved papers, review backlog and last successful build |
| Support | New requests, resolved issues, takedowns, confirmation submissions | Unread, overdue, unresolved and unverified claims |
| Security | Completed sign-ins, failed bursts, lockouts, recovery and session events | Recording gaps and open security alerts |
| Delivery and system health | Send attempts, accepted messages, retries, rebuild outcomes | Failed deliveries, last healthy run and stale data sources |

## Release sequence and evidence required

1. **Data safety and access.** Take a fresh verified backup before implementation. Resolve A01–A03. Test safe failure, stale sessions, concurrent edits and retained scan versions in staging. Keep current production access available during testing.
2. **Workflow correctness.** Fix moderation and server pagination, then validate the analysis schema and editorial permissions. Repeat the five isolated tests above and the earlier OCR tests. Require accurate saved counts before introducing dashboard metrics.
3. **Workspace.** Replace the duplicate navigation with the seven destinations above. Keep legacy links working. Walk an upload, a report, a correction, a failed OCR retry and an expired session on desktop and mobile.
4. **Login and alerts.** Integrate the Portfolio behaviour with MPC's authorised membership and MFA. Test known and new devices, recovery, revoked sessions and relay outages using an isolated test inbox. Do not send to real recipients during QA.
5. **Daily reporting.** Preview a zero-activity day and a busy day. Reconcile totals against source events. Retry a late run, duplicate trigger, partial outage and rejected email. Require one saved report per cutoff and no duplicate delivery before enabling the schedule.

Keep a separate implementation record of staging results, review decisions and deployment status. This document records findings and proposed acceptance criteria only.
