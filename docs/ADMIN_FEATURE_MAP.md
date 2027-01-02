# MPC Questions admin | Feature map aur redesign plan

**2 January 2027 · Planning draft · Owner review pending**

**Quick count.** 7 sections, 45 feature entries, 12 background operations aur 9 proposed work packages. Feature entries mein 18 Code, 11 Partial, 4 Local aur 12 Proposed hain. Ye production completion percentage nahi hai.

Is document mein admin ka current kaam, uske peeche ka data aur proposed screens saath mein hain. Source local repository hai. Production ka current configuration, access, job activity ya delivery check nahi ki gayi. Koi screen, database, automation ya deployment is plan se change nahi hua.

[Navigation](#1-navigation) · [Dashboard](#2-today) · [Feature list](#3-feature-list) · [Paper workspace](#4-paper-workspace) · [Background operations](#5-background-operations) · [Data aur reports](#6-data-aur-reports) · [Design](#7-design-rules) · [Release planning](#8-work-packages)

**Status ka matlab**

- **Code** = current local code mein action ya screen hai. Live availability aur correctness alag verify karni hai.
- **Partial** = action dikhta hai, lekin data, permissions, safety ya confirmation mein known gap hai.
- **Local** = safety change isolated tests mein check hua. Production rollout pending hai.
- **Proposed** = redesign ya naya feature. Admin abhi is par depend na kare.

ADM- feature IDs discussion ke liye hain. Original task IDs aur acceptance checks [MASTER_TODO](MASTER_TODO.md) aur [workflow audit](ADMIN_WORKFLOW_AUDIT.md) mein rahenge. Ye suggested sections alag user roles nahi hain.

## 1. Navigation

**Ek sidebar, saat destinations.** Roz ka kaam pehle, site-wide settings aakhir mein. Search se paper, code, syllabus ya exact ID kholo. Har queue mein filter, selected record aur Back ka context bache.

| Section | Andar kya milega | Primary action | Purana entry point, admin base ke relative |
| --- | --- | --- | --- |
| Today | Pending decisions, blocked jobs, recent activity, service health | Resume review | Root dashboard |
| Inbox | Uploads, paper issues, messages, takedowns, privacy requests | Review next | uploads, settings?tab=reports, settings?tab=contacts |
| Papers | Archive, upload, scans, OCR, analysis, history | Find paper / Add paper | papers, papers/:id/questions, ocr-logs, content?tab=review |
| Academics | Programmes, semester coverage, syllabus library, extraction | Add syllabus | departments, content?tab=syllabus, syllabus-logs |
| Publishing | Notices, handbook, guides, publication status | Create draft | content?tab=notices, content?tab=docs, guide manager proposed |
| Reports | Daily activity, job failures, donation submissions, delivery history | View report | settings?tab=donations for submissions, other reports proposed |
| Settings | Institution, moderation, maintenance, payment configuration, ads, sign-in, security, alerts | Review changes | settings?tab=general, donations, security and global controls in Review |

**Naming decisions.** Student ka “Report a paper” Inbox mein **Paper issues** hai. Management summaries **Reports** mein hain. Donation claims Reports mein, QR/UPI configuration Settings mein. Courses aur Departments agar same data kholte hain toh ek **Programmes** entry rakho. Paper analysis ko paper ke andar rakho. Site-wide ads switch editor mein nahi hona chahiye.

**Compatibility.** [App.tsx](../src/App.tsx) aur [routes.ts](../src/config/routes.ts) ko reference banao. Configured admin base hardcode mat karo. Old questions, questions/:id/questions, syllabus, notices, docs, colleges/*, categories, streams, courses, semesters, exam-types, donations, contacts, reports aur security links preserve karo. Password recovery ka standalone /admin/reset-password route bhi rahe. Query tab, refresh, Back aur direct link ek hi screen kholen.

## 2. Today

Proposed desktop layout. Square brackets actions hain. N ka matlab verified count hai. Production numbers is sketch mein nahi hain.

```text
Today                   Search papers, codes, syllabi         Profile
Last checked [time IST]          Moderation [mode]          [Refresh]

Uploads waiting N   Paper issues N   OCR blocked N   Messages unread N

Needs attention                                  Background jobs
Reason           Waiting since    Next action    Paper OCR       [View]
Missing page     [time]           [Check scan]   Syllabus text   [View]
Upload waiting   [time]           [Review]       Publication     [View]
Takedown         [time]           [Open case]    Delivery        [View]

Recent changes        Actor     Result     Time     [View activity]
```

- First visit par oldest actionable item kholo. Return visit par last queue aur filters restore karo. Priority order mein sensitive requests, data-loss risk, blocked work aur routine review ko alag dikhao. Priority rule owner review ke liye proposed hai.
- Count click karne par matching records aur same filters milen. Pending 0 aur “Could not load uploads” ke alag states hon. Partial outage mein baaki panels usable rahen.
- Har job ka last successful run, last attempt, age aur next action dikhao. Schedule configured hone se “Healthy” assume mat karo. Delivery system configured nahi hai toh “Not configured” dikhao.
- Local [Dashboard](../src/pages/admin/Dashboard.tsx) now merges three queues. Approval happens in Uploads. OCR and syllabus cards use the latest saved job states. Rebuild history remains unavailable. See [review tracker](MASTER_TODO.md#admin-redesign-batches).

## 3. Feature list

### A. Inbox aur moderation

| ID | Admin kya kar sakta hai | Data aur background effect | Redesign decision |
| --- | --- | --- | --- |
| ADM-I01 Partial | Pending uploads refresh, preview aur details inspect | uploadService reads question_papers. Legacy joins aur local fallback real rows chhupa sakte hain | v2 departments + ordered paper_images, ek query se badge aur list. Error par stale decisions disable |
| ADM-I02 Code | Pending upload ke labels correct karna | Paper identity, programme, semester, subject, exam details | Original vs edited fields, save result, duplicate match aur source visible |
| ADM-I03 Partial | Ek paper approve ya reject karna | Current values approved / rejected, approval time aur webhook path. Write failure par local success ka risk | Pending precondition, returned row, reason, actor. “Return for correction” ko rejected se alag model karna hai |
| ADM-I04 Partial | Approve all action | Requested IDs count actual changed count se alag ho sakta hai | Explicit checkboxes, selected count, preview, changed/conflict/failed IDs. Zero updates = zero approvals |
| ADM-I05 Code | Paper report pending, resolved ya dismissed karna | question_paper_reports, linked paper aur issue details | Scan kholo, affected page dekho, decision reason save karo. Query failure ko empty mat dikhao |
| ADM-I06 Code | Messages search/filter, status change, copy reply, mail client open, record reply aur delete | contact_submissions. Unread, in progress aur resolved. External mail client ka receipt nahi milta | Draft, opened externally, manually confirmed aur resolved alag. Delete secondary confirmation mein |
| ADM-I07 Proposed | Sensitive case ko restricted queue se handle karna | Existing contact reasons include copyright, privacy, broken scan, missing paper, upload issue aur feedback | Takedown/privacy ko priority, limited details, owner, decision log. Paper row deletion se R2 URL band nahi hota |

**Review example.** Student ne teen scans submit kiye, page 2 unreadable hai. Reviewer scan 2 select kare, reason record kare aur correction request choose kare. Approval ya publication event fire na ho. Next item same queue mein khule. Correction request ka actual student delivery channel abhi design hona hai.

### B. Papers, scans aur OCR

| ID | Admin action | Data aur operation | Redesign decision |
| --- | --- | --- | --- |
| ADM-P01 Partial | Archive search, filters, pagination, preview | question_papers, departments, semesters, paper_images. Existing admin list first 100 records tak limited ho sakti hai | Server-side filters, sort, counts, exact code/ID, Odia search, direct link. Row 101+ test |
| ADM-P02 Code | Admin upload, files select, metadata submit | WebP conversion, Worker upload, R2 keys, parent paper + image rows | Per-page progress, preview/order, duplicate warning, failed page retry, final visibility clearly show |
| ADM-P03 Code | Title, subject, programme, semester, exam year/type, code, contributor jaise details edit | Parent record and linked academic identifiers | Unknown contributor ko unknown rakho. Actual file sizes aur formats use karo. Metadata save aur scan switch ke separate outcomes |
| ADM-P04 Local | Existing scans replace karna | Equal page count, 1–12 pages, fresh keys, Worker validation, commit_scan_revision transaction. Protected OCR, active job aur stale keys block replacement | Before/after pages, validation reason, review confirmation. Page add/remove aur protected OCR replacement ko unsupported dikhao |
| ADM-P05 Local | Paper delete action | Guarded Worker parent delete karta hai. Child FK cascade ya history restriction apply hoti hai. R2 scans retained | Remove from archive, hide from public aur permanent file removal ka difference explain karo. Shared file cleanup offer mat karo |
| ADM-P06 Code | Scan ke saath extracted questions dekhna, eligible content save karna, OCR run karna | AdminPaperQuestionsEditor, aiOcrService, Worker /api/ocr, paper text/HTML fields. Existing protected text par save disabled ho sakta hai | Run OCR ka cost/scope, source pages, result preview, human verification separately show |
| ADM-P07 Partial | OCR queue filter, auto refresh, retry | v_ocr_queue_summary + question_papers detail, status, attempts, model, error, next retry. Recent 200 limit | Oldest pending accessible, complete totals, retry reason aur original diagnostics retain karo. S04/O01–O03 |
| ADM-P08 Proposed | Verified text ki correction suggest, compare aur approve karna | New OCR revision and reviewer event required. Scan history OCR history nahi hai | Original protected rahe. Concurrent human edit par stale save block. Restore as a new revision |
| ADM-P09 Partial | Syllabus link, overview, exam pattern, topics, unit mapping aur preparation notes edit | mpc_analysis_queue, paper_analysis, public_syllabi. Source hash aur updated_at checks. M05 dependencies | Draft, return, reviewed, publish. Single match bhi manually verify karo. Published edit ka rebuild status alag |
| ADM-P10 Proposed | Duplicate groups aur content exceptions review | Compare paper code, year, metadata, source pages and existing references | Keep both, mark distinct, needs correction. Automatic deletion nahi. Shared key duplicate paper ka proof nahi |
| ADM-P11 Proposed | Version history aur restore | scan_revisions previous/new page data, timestamps, actor. Browser history viewer abhi available nahi | Restricted history access. Current keys plus old bytes verify karke compensating revision. Direct overwrite forbidden |

### C. Academics aur syllabus

| ID | Admin action | Data aur operation | Redesign decision |
| --- | --- | --- | --- |
| ADM-A01 Code | Programme create/edit/delete, name, short name, slug, UG/PG, semester count, order aur active status manage | departments, programme identifiers, related semesters and papers | Dependency counts before removal. Same department ke multiple nav entries hatao |
| ADM-A02 Partial | Semester sync | Department save aur semesters insert alag calls hain | Missing semesters compare karo. Sirf missing rows retry karo. Partial save warning |
| ADM-A03 Code | PDF upload, course/semester assign, title, regulation/session aur status edit | Syllabus upload Worker, R2, syllabi. Public projection public_syllabi | Cohort, PDF preview, active version, missing metadata aur public visibility verify |
| ADM-A04 Code | Approve, activate/deactivate, archive status ya delete | Syllabus status pending / approved / archived and active flag. Syllabus deletion R2 files affect kar sakti hai | Default draft, old version retain, affected paper links preview. Scan retention policy PDF par assume mat karo |
| ADM-A05 Partial | Extraction queue dekhna aur requeue | v_syllabus_extract_summary, syllabi extraction status, attempts, timestamp, error | Recent 200 limit remove. Original PDF open, meaningful text and legacy Odia check before marking reviewed |
| ADM-A06 Proposed | Semester-wise coverage gaps dekhna | Programme × semester × cohort, count distinct approved papers and applicable syllabi | Missing, unknown aur not applicable separate. Cell click se filtered list |

### D. Publishing

| ID | Admin action | Data aur operation | Redesign decision |
| --- | --- | --- | --- |
| ADM-C01 Code | Notice create, edit, preview, draft, publish, visibility change, delete | notices, notice_buttons, attachments and links | Draft default, mobile preview, attachment validation, date, approver, prior version |
| ADM-C02 Code | Handbook section create/edit, slug aur description set, ordering change | doc_sections, section visibility and sort | Slug conflict check, public link impact and nested item count before delete |
| ADM-C03 Code | Handbook page create/edit, move between sections, reorder, publish/unpublish, delete | docs and section reference | Draft autosave proposal, unsaved indicator, preview and version history |
| ADM-C04 Proposed | Guide assignments, sources, examples, reviewer aur publication manage | Current article catalogue in src/data/articlesData.ts. [Editorial backlog](EDITORIAL_BACKLOG.md) and G01–G18 are assignments | Existing guides review first. Unique reviewed URLs count karo. Dedicated guide editor abhi proposed hai |
| ADM-C05 Partial | Rebuild request aur published output check | Review uses requestRebuild, Worker webhook, configured Pages hook. Static generator aur Worker rendering separate hain | Save, queued, build failed, deployed, public URL checked. Retry rebuild bina content dobara save kiye |
| ADM-C06 Proposed | Public quality check | Canonical, sitemap, RSS, source images, OCR, static HTML, Worker and React output | Mismatch list with URLs. Thin paper ko auto-hide mat karo. Ad eligibility alag check karo |

### E. Reports, support operations aur donations

| ID | Admin action | Data aur operation | Redesign decision |
| --- | --- | --- | --- |
| ADM-R01 Code | Recent donation confirmations dekhna | donation_confirmations, public_donation_supporters limited projection | Private references mask karo. Submitted count ko received money mat dikhao |
| ADM-R02 Proposed | Donation claim review aur reconciliation | Independent verification evidence, reviewer and time required | Submitted, needs check, verified, rejected. Amount totals only from verified records |
| ADM-R03 Proposed | Daily summary, history, preview aur aggregate CSV | Timestamped event records + cutoff snapshots required | Date range, timezone, missing coverage, saved report revision. Email send optional and off |
| ADM-R04 Proposed | Delivery failures inspect aur retry | Delivery key, attempt, provider outcome, next retry, redacted error | Generated, queued, accepted, delivered, failed alag rakho. Duplicate send avoid karo |
| ADM-R05 Proposed | Cross-job operational view | Read-only links to OCR, syllabus, publication, media and alert queues | Last success and oldest failure. Retry original queue mein permission check ke saath |

### F. Settings, identity aur security

| ID | Admin action | Data aur operation | Redesign decision |
| --- | --- | --- | --- |
| ADM-S01 Code | Institution name, short name, tagline aur contact email edit | site_settings and siteSettingsService | Preview public impact. Show changed fields and last saved time |
| ADM-S02 Code | Upload size setting aur auto approval toggle | site_settings.auto_approve_uploads affects intake. Worker limits independently apply | Current policy Inbox mein visible. Before/after preview. Auto-approved count manual review se separate |
| ADM-S03 Code | Maintenance mode, message aur until time set | site_settings. Enforcement coverage verify separately | Effective time IST, visitor preview, admin recovery path, audit |
| ADM-S04 Code | Donation QR, UPI ID, display name, headline, tagline aur dialogues edit | donation_settings and QR asset upload | Preview beneficiary details, confirm sensitive changes, record actor |
| ADM-S05 Partial | Site-wide ads toggle currently in Review | site_settings.ads_enabled and consent, analysis and rendering dependencies | Move to Settings. Default off, eligibility preview. Require static and runtime parity before any activation |
| ADM-S06 Local | Sign in, TOTP challenge, cancel, retry, logout | Supabase Auth, is_admin, AAL, factor lookup, token expiry, 30-minute inactivity logic | Unavailable closes workspace. Recheck role after challenge. Direct DB step-up enforcement pending |
| ADM-S07 Code | Forgot password, recovery link, change password | ResetPasswordPage, adminAuthService, Supabase Auth and recovery session | Expired link, resend cooldown, clear completion state. Avoid disclosing account existence |
| ADM-S08 Local | Authenticator setup, QR enrollment, code verify, remove factor | Supabase MFA. Failed factor load shows Retry | Hide setup until status known. Never put QR secrets, OTP or tokens in logs |
| ADM-S09 Partial | Current device inspect, sign out other sessions, audit search | Browser device details, Supabase sessions, admin_audit_logs. Current security view reads recent 100 | Authoritative device list, revoke one, full event pagination and recording failures still proposed |
| ADM-S10 Proposed | Login alerts, daily report recipients and preferences | Private Worker relay and event queue required | Separate admin recipient, test inbox, redacted previews and explicit enable. No credentials in frontend |

**Scope boundary.** “Security & Admins” label ko full user management mat samjho. Admin invitation, role assignment, arbitrary student account editing, direct SQL console, force-delete shared files aur production deployment controls is inventory mein available features ke roop mein verified nahi hain.

## 4. Paper workspace

Ek paper ka ek detail URL. Header mein title, paper code, semester, year aur **Open public page**. Source missing ho toh unavailable reason. Long dropdown se poora archive load na karo.

| View | Primary content | Main action | Failure behaviour |
| --- | --- | --- | --- |
| Details | Programme, semester, exam, source, contributor, tags | Save details | Dirty fields preserve, conflict par reload/compare |
| Scans | Ordered thumbnails, page count, zoom, dimensions, bytes | Stage replacement | Missing page ya stale keys par previous set active |
| OCR | Scan left, extracted text right, selected page, provider status | Review text | Existing protected text par propose correction |
| Analysis | Source, syllabus PDF, five editorial fields, reviewer | Save draft / review / publish | Missing schema par sirf ye view unavailable |
| History | Old/new metadata, scan revisions, reviewer and timestamp | Compare | No direct overwrite. Restore needs a fresh reviewed revision |

**Status example.** Ek paper ek saath Approved, OCR done, Human review pending aur Rebuild failed ho sakta hai. Student-facing link alag verify karo. “Retry rebuild” sirf publication job ko repeat kare. OCR aur approval dobara run na hon.

**Mobile flow.** List → selected paper → Scan / Details switch → labelled sticky decision buttons → Next item. Back par list ka query, sort, page aur scroll restore ho. Keyboard se Escape dialog band kare aur focus original control par aaye. Unsaved changes par Stay, Save draft ya Discard ka accessible dialog.

## 5. Background operations

Ye inventory local source aur Wrangler configuration se hai. Cron ka interval success guarantee nahi karta. Monitor kholne se cron start nahi hota.

| Operation | Trigger aur data flow | Admin ko kya dikhna chahiye |
| --- | --- | --- |
| Upload checks | Browser conversion → Worker Turnstile or authorized admin route → KV rate limit and file validation → R2 → Supabase metadata | Per-page result, blocked reason, staged files, metadata outcome and moderation mode |
| Approval | Admin decision → conditional database result required → paper-approved webhook → edge discovery cache purge and IndexNow path | DB result, webhook result and public freshness separately. Existing failure handling M02 mein fix karni hai |
| Scan revision | Worker checks R2 head metadata → service-only RPC locks parent/pages → history insert + page switch in one transaction | Old/new pages, conflict, protected source, rollback and retained files. No automatic orphan cleanup |
| Paper OCR | OCR Worker cron every 5 min in config. Default batch 1, max 3. Default 2 attempts. Claim, fetch scans, provider call, cleaned output, conditional save. Stale logic uses 10 min | Pending, ongoing, done, failed, attempt, age, quota pause, retry time. S04 race checks still open |
| Syllabus extraction | Separate Worker every 5 min in config. Oldest pending PDF with file URL, one per selection, conditional claim and save, default 2 attempts | File, page count, last attempt, text quality, failed reason, safe retry |
| Monitor refresh | OCR and syllabus screens poll every 15 seconds when auto refresh is enabled. Current detail queries cap at 200 | Last loaded and sample coverage. Browser refresh must not trigger jobs |
| Manual OCR | Authorized Worker /api/ocr plus editor service | Distinguish manual run, saved output and reviewer acceptance. Show provider errors without credentials |
| Public forms | Worker /api/public/contact, /report and /donation under the same /api/public prefix → corresponding submission tables | Accepted, duplicate, rate limited, validation failed and unavailable. Hide sensitive details from badges |
| Publication | Analysis save may request rebuild via /api/webhooks/paper-approved with rebuild flag. Pages hook outside local mode. Static build generates pages, sitemap and feeds | Last build, affected URL, cache check, failure and retry. Hook acceptance alone cannot prove public content |
| Bot and bridge | Bot Worker has a 10-min keepalive/proactive schedule, search, intake and pending paper code. WhatsApp bridge is a separate process | Runtime unknown. Show health only with evidence. Check bot direct bucket writes separately before release. Main Worker tests do not prove protection on every writer |
| Audit and sessions | Auth events, local inactivity, role checks, Worker JWT checks and browser audit writes | Sign-in outcome, session expiry, audit coverage and missing records. No password, OTP, token or raw provider response |
| Scheduled email | Proposed D08–D10. No report automation enabled by this plan | Recipient configuration, preview, next cutoff, attempts and delivery status. Keep sends off |

**Manual tools.** Content audit, snapshot export, batch OCR scripts, static generation, SEO parity checks and migrations are operator tasks. Ek dashboard refresh ke saath inhe automatically execute mat karo. Database work next agent ke liye [HANDOFF.md](../HANDOFF.md) mein hai.

## 6. Data aur reports

### Historical reference, dashboard defaults nahi

[2 January record](MASTER_TODO.md) aur [S01 snapshot](../HANDOFF.md) ke alag timestamps hain. Current counts ke liye future approved data check chahiye. Is plan mein production query nahi hui.

| Measure | Recorded value | Dashboard ka rule |
| --- | --- | --- |
| Total / approved | 426 / 422 | Baaki 4 ko pending assume mat karo. Har status independently count karo |
| Image rows / distinct keys | 802 / 772 | 30 keys do-do papers mein shared. Scan pages aur unique stored files alag units hain |
| Structured questions | 0 rows | HTML/OCR available ho sakta hai. Empty paper_questions se blank archive infer mat karo |
| OCR | Later S01 snapshot mein 422 approved jobs done | Human verified count separately query karo. Earlier 62 ka number same time ka nahi hai |
| Syllabus | Earlier audit mein 32 approved, 32 extracted | Readable, searchable aur correct cohort independently verify karo |
| Published analysis target | 422 approved par 380 | Ceiling of 90% of current approved papers. Distinct published paper IDs only |
| Guides and ads | Target 15 reviewed guides. Paper ad rule includes 800 characters and published analysis | Owner targets. Consent, site switch, route rules and deployed output bhi check karo. No automatic activation |

### Metric definitions

| Label | Calculation | Click destination |
| --- | --- | --- |
| Uploads waiting | Pending paper IDs, oldest created time | Inbox → Uploads, oldest first |
| OCR blocked | Failed, overdue ongoing aur quota-deferred ko separate buckets mein count karo. Ek paper ko total mein once count karo | Papers → OCR with matching filter |
| Needs human review | Approved OCR output with no verified review. Missing text alag | Papers → OCR → Review |
| Unresolved issues | Pending reports. Contact tickets ko add karne se pehle duplicate case links check karo | Inbox → Paper issues |
| Unread messages | Unread submissions. Sensitive open cases separate subset ho sakte hain | Inbox → Messages |
| Analysis coverage | Distinct eligible published paper IDs divided by approved IDs. Denominator zero par unavailable | Papers → Analysis |
| Publication backlog | Saved revisions jinke corresponding build/public confirmation pending hain | Publishing → Status |
| Delivery failures | Distinct failed delivery keys. Attempts ko messages ki tarah sum mat karo | Reports → Delivery |

**Proposed daily report.** 21:00 Asia/Kolkata default suggestion hai. Previous cutoff inclusive se current cutoff exclusive tak events count karo. Cutoff par queue snapshots alag store karo. Example mein aaj 10 uploads aaye aur 6 approve hue toh pending 4 bolne se pehle opening balance, automatic decisions aur other changes verify karo. Missing history ko “Unavailable” dikhao.

- Sections mein intake, OCR pages, human edits, analysis, notices, syllabus, support, donations, security aur next three actions hon.
- Report pehle save ho. One report key per site/type/cutoff. Retry same saved version use kare. Regeneration new revision ho. Five unsuccessful delivery attempts ke baad manual review proposed hai.
- Email/CSV aggregate only. Student names, raw messages, scans, IP addresses, credentials aur payment references exclude karo. Delivery aur daily schedule owner approval tak off rahen.

## 7. Design rules

| Situation | Expected behaviour |
| --- | --- |
| Desktop | Single sidebar, short breadcrumb, search, one primary action and profile menu. No repeated top navigation |
| Phone | Drawer, compact records with title, status and labelled menu. Scan and Details switch. Avoid wide tables and icon-only decisions |
| Loading | Relevant panel skeleton, last refresh time, stale data read-only. No invented counts |
| Empty | Verified query successful aur zero matches. Filter clear option |
| Error / offline | Plain message, Retry, previous timestamp. Failed save par typed text preserve karo |
| Concurrent edit | User ko changed fields compare karne do. Silent overwrite mat karo |
| Destructive action | Accessible modal, record name, affected links and retention impact. Default focus safe action par |
| Expired session | Privileged work close. Sensitive draft browser storage mein blindly persist mat karo. Safe recovery plan required |
| Keyboard / accessibility | Visible focus, labelled buttons, status text plus colour, focus return, practical 44 px targets, 200% zoom |

[Design system](UI_DESIGN_SYSTEM.md) follow karo. Canvas #F7F7F4, white surfaces, #D9DEE5 hairlines, dark ink, blue primary action. Sentence case headings, weight 500–600. Self-hosted Plus Jakarta Sans UI, Newsreader editorial titles, JetBrains Mono numeric data and Noto Sans Oriya. Home container width/padding aur public Support button unchanged. Desktop 1440, tablet 1024/768, phone 390/360 aur keyboard-only test karo.

**Proposed sign-in.** Ek focused form rakho. Email/password, forgot password aur clear error. Challenge tabhi dikhao jab enrolled session ko zaroorat ho. Retry aur Cancel visible hon. Unavailable state mein workspace closed rahe. Password, TOTP, role aur final session confirmation ke baad hi successful sign-in event banao. Security screen mein current device aur session list alag rakho. D07 mein server throttling, recovery cooldown aur individual session revocation pending hain.

## 8. Work packages

Owner order decide karega. Neeche har row ek independently discuss karne wala package hai. Koi package automatically start nahi hoga.

| Package | Scope | Dependency / acceptance test |
| --- | --- | --- |
| W1 Navigation | D01, D06, sidebar, mobile drawer, breadcrumbs and header | All old links, query tabs, Back and keyboard work. No duplicate navigation |
| W2 Today | D02, real counts, oldest work, job health | M01–M04 and trustworthy totals. One failed service must leave other cards usable |
| W3 Inbox | M01–M03, M06–M08, D05 | Pending queue, one decision, bulk conflict, empty vs error, external reply status |
| W4 Paper workspace | M04, M10, D03, O01–O06 | S02–S04, row beyond 100, protected OCR, two admins, interrupted upload, no lost scans |
| W5 Academics | M09, O07, syllabus part of D04 | Partial semester retry, no duplicates, PDF fallback, actual extraction quality |
| W6 Publishing | M05, D04, O08–O09, C01–C04 | Reviewed source, draft/public boundaries, stale conflict, failed rebuild and public parity |
| W7 Security | S03, S05, D07–D09 | Real role and AAL checks on an isolated stack, audit coverage and redacted alerts |
| W8 Reports | D05, D08–D10, O10 | Confirmed events, cutoff snapshots, private preview, retry and duplicate prevention |
| W9 Release review | C05–C06, R01–R05 | Owner-approved staging and deployment checks. Ads, email and production changes require separate decisions |

**Suggested first design review.** W1 + a static Today screen + one Inbox-to-paper flow. Review on desktop and phone using labelled sample data. If layout works, connect verified queues one at a time. S04/S05 remain safety dependencies for affected releases.

### Code index

- [All admin screens](../src/pages/admin/) · [Layout](../src/pages/admin/AdminLayout.tsx) · [Content tabs](../src/pages/admin/AdminContentHub.tsx) · [Settings tabs](../src/pages/admin/AdminSettingsHub.tsx)
- [Upload review](../src/pages/admin/PendingUploads.tsx) · [Paper list](../src/pages/admin/ManagePapers.tsx) · [OCR editor](../src/pages/admin/AdminPaperQuestionsEditor.tsx) · [Analysis](../src/pages/admin/Review.tsx)
- [Services](../src/services/) · [Database](ARCHITECTURE_AND_DATABASE.md) · [Upload pipeline](UPLOAD_PIPELINE.md) · [Security](SECURITY_AND_WAF.md) · [Current routing](ROUTING_AND_ADMIN_GUIDE.md)
- [Worker](../cloudflare-worker/worker.js) · [Paper OCR](../cloudflare-worker/ocr-cron-worker/src/index.js) · [Syllabus extraction](../cloudflare-worker/syllabus-cron-worker/src/index.js) · [Bot](../cloudflare-worker/bot-worker/src/index.js) · [Bridge](../whatsapp-bridge/index.js)

