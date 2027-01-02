# Changelog (v2 Redesign)

## 2027-01-02 | Phase 3 live deployment & shared Apps Script mail relay
- Applied additive Supabase migration `supabase/migrations/20270102000300_admin_updates.sql` (`admin_deliveries` + Realtime publication, 6 search/queue indexes, 19 `mpc_admin_must_use_totp` restrictive policies) and tightened `public.admin_deliveries` grants (`anon` revoked all; `authenticated` SELECT-only).
- Integrated `MPC.gs` + 6-line `doPost` dispatch into existing `Portfolio Notifications` Apps Script **Version 2** (same `/exec` URL, independent `MPC_RELAY_SECRET`, Portfolio relay verified `PASS`).
- Deployed `mpc-r2-upload` Worker (`01a1b514-d11d-420b-9658-d35998e9c4c7`) with `MPC_MAIL_START_AT=2027-01-02T13:09:00.000Z`, `MPC_MAIL_ENABLED=true`, `MPC_DAILY_ENABLED=true`, `MPC_OPERATIONS_ENABLED=true`.
- Owner confirmed real Gmail inbox receipt of automated test alert (`mpc-first-qa-01`). Recorded full evidence & rollback plan in `docs/PHASE_3_PRODUCTION_VERIFICATION.md` and updated `HANDOFF.md`.
- Fixed live Cloudflare Workers `redirect: 'error'` `TypeError` (`19c0ae2`) and secret `.trim()` hardening (`8f8ddd0`), deploying `mpc-r2-upload` **`8818be30-7220-4687-b269-d8edadaf5ee2`**. Confirmed 7/7 real live `public.admin_deliveries` events delivered with `state = 'sent', attempts = 1` (`admin.login.new_device`, `daily.digest:2027-01-01`, `admin.logout`, `admin.password.reset_requested`, `admin.password.changed`, `admin.login`, `admin.logout`).

Latest owner direction, 2 January 2027. Antigravity handles live testing and deployment. Reuse the existing Portfolio Notifications Apps Script with owner-only delivery, a separate MPC signing secret and a scoped handler. The local bundle supersedes the separate project plan. No live send or release. [Antigravity mail handoff](docs/ANTIGRAVITY_MAIL_HANDOFF.md).

Phase 3 local checkpoint, 2 January 2027. Portfolio-style recovery, required TOTP, backup selection, alert queue, 21:00 IST digest, Realtime dashboard, database indexes and optional Elasticsearch are implemented locally. No new hosted changes. Keep release gates open for staging, real delivery, search freshness and device history. Batch 4 remains on hold. [Tests, migration order and rollback](docs/PHASE_3_ACCESS.md).

## 2027-01-02 | OCR monitor and paper rendering

Local verification on 2 January 2027 restored shared paper HTML and removed unconditional ad scripts. The offline build matched 422 approved URLs, 422 transcriptions and 422 identical Worker responses. All 422 remain thin in the no-analysis fixture. The OCR monitor searches beyond 200 records. No release or data changes.

## 2027-01-02 | Today review build

Separated publishing timestamps and added independent retries for event reads. Job history includes first-run successes with zero retries. Successful logins group by local calendar day. Batch 3 awaits owner review.

## 2027-01-02 | Database rollout

On 2 January 2027 the owner authorised pending database changes. Supabase now has scan revision history, analysis review with ads off and publishing events. No Worker or frontend release, R2 operations or content edits. See [database verification](docs/DB_VERIFICATION_20270102.md).

## 2027-01-02 | Paper viewer

Removed course, syllabus and article suggestions and their extra viewer requests.

## 2027-01-02 | Today and student navigation

Added oldest-first work queues, focused Inbox links, job timestamps and grouped security activity. Restored three student navigation links. Publishing rebuild history is unavailable. Local changes only.

## 2027-01-02 | Admin navigation

Added a shared sidebar and mobile drawer, page and paper search, pending upload count, session timer and profile menu. Preserved existing admin links. Local only.

## 2027-01-02 | Admin design scheme

Added scoped admin tokens, shared controls, sentence-case labels and icon-labelled status badges. Applied the shared table and filters to Papers and common tabs to Settings and Content. Local browser fixtures preserve the previous batch screenshots. No deployment or database change.

## 2027-01-02 | Admin archive and navigation review

The admin archive requests exact approved counts, paginated results and server search. Local navigation follows query tabs and configured paths. Removed the duplicate upload plus and unverified health claims. Screenshots and test limits are in docs/MASTER_TODO.md.

## 2027-01-02 | Local admin MFA checks

Blocked inconsistent MFA responses, cleared delayed verification after cancellation and rechecked role and expiry before workspace access. Added isolated Chrome tests and a retry state for unavailable authenticator settings. Direct database assurance checks remain open.

## 2027-01-02 | Shared scan protection (local)

Paper deletion now relies on a single parent delete with database cascades. Worker cleanup retains scan objects, including abandoned uploads. The 30 shared keys passed mocked delete and overwrite tests. PostgreSQL 17.12 and Miniflare passed a separate two-paper test including forced failures and a reverse revision. No deployment.

## 2027-01-02 | P0 local verification

Repeated the S01 export and private restore. Found 30 scan keys shared across papers and added a cross-paper check to the S02 verification plan.

Staged equal-count scan revisions with protected history, blocked uncertain admin MFA, guarded OCR retries and added isolated regression tests. See [remaining checks](docs/MASTER_TODO.md#p0-verification-record-2-january-2027). No live migration or deployment.

## 2027-01-02 - Combined project checklist

Linked the [master TODO](docs/MASTER_TODO.md) to all 30 admin findings, OCR and publishing checks, the 18 editorial assignments and the live release criteria. Documentation only.

## 2027-01-01 - Syllabus PDF text extractor & Admin monitor
- Added additive-only Supabase migration `supabase/migrations/20270101000000_syllabus_extract_queue.sql` introducing `extracted_html`, `extract_status` (`pending`/`ongoing`/`done`/`failed`), `extract_attempts`, `extract_pages`, `extract_chars`, `extract_remark`, `extract_error`, `extract_updated_at`, queue index `idx_syllabi_extract_queue` on `public.syllabi`, `extracted_html`/`extract_status` on `public.public_syllabi` (excluding `uploaded_by_email`), and `public.v_syllabus_extract_summary`.
- Added low-computation Python worker `scripts/syllabus-extract-worker.py` (PyMuPDF, strictly `public.syllabi` only, 1 row at a time, 25 MB cap, `gc.collect()`, atomic claim PATCH, 2-attempt retry, escaped semantic HTML `<section class="syllabus-page" data-page="N">`, `--dry-run`, `--once`, `--loop --interval`).
- Added **Admin Syllabus Queue & Logs** monitor (`src/pages/admin/SyllabusMonitorPage.tsx`, route `${ADMIN_BASE_PATH}/syllabus-logs`, sidebar link in `src/pages/admin/AdminLayout.tsx`).
- Updated `src/services/syllabusService.ts`, `src/components/SyllabusCurriculumArticle.tsx`, and `scripts/generate-static-site.js` to render and statically pre-render `extracted_html` safely via `sanitizeQuestionArticleHtml` / `sanitizeServerSideHtml` (also fixed `Â·` mojibake in `generate-static-site.js`).

## 2027-01-01 - Admin workflow audit

Recorded [30 findings and the proposed redesign](docs/ADMIN_WORKFLOW_AUDIT.md), including isolated workflow checks, the Portfolio login comparison, email delivery requirements and the daily report contract. Documentation only.

## 2027-01-01 - OCR review

Recorded the [queue snapshot and open regression tests](docs/OCR_REVIEW_2027-01-01.md). Corrected the documented cron interval, batch size and fallback behaviour. No runtime changes.

## 2026-12-31 — Automated Background OCR Cron Worker & Safe Queue Migration
- Added non-destructive Supabase migration `supabase/migrations/20261231000000_ocr_cron_queue.sql` introducing `ocr_html`, `ocr_job_status` (`pending`/`done`/`failed`), `ocr_attempts`, `ocr_updated_at`, and a partial queue index on `public.question_papers` without altering the existing `ocr_status` column or metadata.
- Added standalone Cloudflare Cron Worker (`cloudflare-worker/ocr-cron-worker/`) with `wrangler.toml` (`*/15 * * * *`), `.dev.vars.example`, direct `MPC_PAPERS` R2 binding, `gemini-3.5-flash-lite` Vision OCR, strict HTTP `429`/quota abort handling, XSS-safe UTF-8 semantic HTML sanitizer (English/Odia/Hindi + math/science symbols), and `CRON_SECRET`-protected `POST /run-now`.
- Synced `docs/UPLOAD_PIPELINE.md`.
- Added live **Admin OCR Queue & Logs** monitor (`src/pages/admin/OcrMonitorPage.tsx`, route `${ADMIN_BASE_PATH}/ocr-logs`) with `Done`/`Ongoing`/`Pending`/`Failed` cards, active row indicator, 15s auto-refresh, model & token breakdown, actor/source (`Admin verified` vs `OCR Cron Worker`), IST timestamps, remarks/errors, search/filter tabs, and one-click `Re-queue`.
- Upgraded `src/lib/katexRenderer.ts` (`\[...\]`, `\(...\)`, `output: "htmlAndMathml"`, escaped fallbacks), added semantic OCR HTML styling under `.question-paper-article` in `src/index.css` (`.ocr-page`, `h2`/`h3`/`h4`, `p`, `ul`/`ol`/`li`, `sub`/`sup`, `hr`, `.chem-formula`, Odia/Hindi/math wrapping), and synced `ocr-cron-worker` with `OCR_PRODUCTION_SPEC.md` (row-by-row `BATCH_SIZE=1`, `pending`/`ongoing`/`done`/`failed` statuses, `ocr_remark`/`ocr_error`/`next_retry_at`/`ocr_model_used`/`ocr_tokens_total`, `v_ocr_queue_summary` view, compact prompt, `cleanEscapedUnderscores()`, 5-step page-number auto-detection & sorting, inline `[[DIAGRAM:...]]` annotations, 4-step Gemini→OpenRouter fallback chain, `5.0s` pacing, `*/5 * * * *` cron, and `CRON_SECRET`-protected `GET /status`).

## 2026-12-25 — AdSense Verification & Non-Personalized Ads Under Consent Mode v2
- Added async `adsbygoogle.js?client=ca-pub-6478099902530820` (`id="mpc-adsense-script"`), `google-adsense-account` meta, and Google Consent Mode v2 default `'denied'` to both `index.html` and `scripts/generate-static-site.js` (so pre-rendered SSG HTML pages no longer strip AdSense/Consent tags; omitted on `noindex`/`404.html`).
- Detached inherited `Cache-Control` on `/ads.txt` in `public/_headers` (`! Cache-Control`) to prevent duplicate `Cache-Control` headers.
- Updated `src/lib/consentManager.ts` and `docs/SEO_AND_LLM_DISCOVERY.md`.

## 2026-12-20 — Remove Accidental `noindex` Race Conditions Blocking Indexing
- Added explicit `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />` to `index.html`, `src/hooks/usePageMeta.ts`, and `scripts/generate-static-site.js` default output.
- Fixed dynamic `noindex` race conditions in `src/pages/QuestionBank.tsx`, `src/pages/SyllabusDirectoryPage.tsx`, `src/pages/PaperViewerPage.tsx`, and `src/pages/CourseSyllabusPage.tsx` so base `/questions`, `/syllabus`, and pages undergoing loading or transient network errors never inject `noindex`.
- Confirmed `public/_headers` has zero `X-Robots-Tag: noindex` headers and synced `docs/SEO_AND_LLM_DISCOVERY.md`.

## 2026-12-18 — Entity SEO (`sameAs`) & Mobile Viewer Polish
- Added `"sameAs": ["https://www.instagram.com/mpcquestions/"]` to `EducationalOrganization` JSON-LD across `index.html`, `src/pages/Home.tsx`, `scripts/generate-static-site.js`, and `cloudflare-worker/worker.js` (and synced `docs/SEO_AND_LLM_DISCOVERY.md`).

## 2026-12-17 — AdSense Publisher Policy & Technical SEO Hardening
- Hardened `AdSlot.tsx` (`my-8` clearance, `"Advertisement"` label, `min-h-[108px]` zero-CLS) to strictly suppress ads on `/upload`, `/syllabus/upload`, `/donate`, `/contact`, `/privacy`, `/terms`, `/admin/*`, `404`, Maintenance Mode (`isNoindex: true`), and empty/loading states, and mounted it cleanly on content-rich routes (`/`, `/questions`, `/questions/:slug`, `/syllabus`, `/articles`, `/articles/:slug`, `/docs`, `/cgpa-calculator`).
- Updated `public/_headers` CSP for AdSense, DoubleClick, Funding Choices, and `adtrafficquality.google`, and added `/articles`, `/articles/*`, `/cgpa-calculator` to `public/robots.txt`.
- Enhanced JSON-LD (`BreadcrumbList` on `/articles/:slug` & `/cgpa-calculator`, `TechArticle` + `BreadcrumbList` on `/docs/:slug`, `["Article", "LearningResource"]` + `BreadcrumbList` on `/questions/:slug`) and synced `docs/SEO_AND_LLM_DISCOVERY.md`.

## 2026-12-17 — 2027-28 Session Update, Simple Calculator Guide & Official Portal Links
- Updated sanctioned seats, exam pattern, fee structure, and marks rules in `/articles` and `/docs` to **2027-28** session reference.
- Embedded official college portal links (`https://mpcautocollege.org.in/`) across `/articles`, `/docs`, and `/cgpa-calculator` for checking official results, notices, exam schedules, and admission circulars.
- Simplified `/cgpa-calculator` with a 3-step How-to-Use guide, clearer credit labels (`4 Cr (Core)`, `3 Cr (MDC/SEC)`), and per-row Grade Point (`GP`) preview badges.

## 2026-12-17 — 2026-27 College Calendar Integration (`/docs`, `/articles`, `/cgpa-calculator`)
- Added verified, privacy-scrubbed 2026-27 M.P.C. (Autonomous) College institutional dataset (`src/data/mpcHandbookData.ts`) with zero personal/staff phone numbers.
- Upgraded `/docs` (`src/services/docHandbookData.ts` + `table` block support in `DocBlockRenderer.tsx` + `BreadcrumbList` JSON-LD) with 8 official reference documents covering all 68 programmes, 2026-27 fees, UG NEP-2020 & PG regulations, campus room directory, 2026 holidays, library/hostel rules, and awards.
- Built `/articles` and `/articles/:slug` (`src/data/articlesData.ts`, `ArticlesPage.tsx`, `ArticleDetailPage.tsx`) with 8 student guides, category filter tabs, Quick Answer boxes, and `Article` + `FAQPage` JSON-LD.
- Built `/cgpa-calculator` (`CgpaCalculatorPage.tsx`) implementing `(CGPA - 0.50) x 10`, SGPA paper rows, cumulative CGPA, official grading table, and `WebApplication` JSON-LD.
- Wired Footer (`Archive`, `Guides & Tools`, `Information & Legal`), `App.tsx` routes/aliases, `scripts/generate-static-site.js` SSG, `cloudflare-worker/worker.js` sitemaps, and `llms.txt`.

## 2026-12-17 — Cross-Device Locked Typography & AI Governance
- Replaced external Google Fonts with self-hosted `@fontsource/plus-jakarta-sans`, `@fontsource/newsreader`, `@fontsource/jetbrains-mono`, and `@fontsource/noto-sans-oriya` `.woff2` subsets imported in `src/main.tsx`.
- Locked `--font-sans`, `--font-serif`, `--font-mono`, and `--font-odia` in `src/index.css` and `src/design-tokens.ts` with `font-synthesis: none`, `tabular-nums`, and `font-family: inherit` on all form controls/placeholders to prevent mobile OEM font overrides.
- Applied `font-serif` (`Newsreader`) to editorial titles on `/about`, `/docs`, `/docs/:slug`, `/syllabus/:slug`, and `SyllabusPostCard` document covers, and cleaned `index.html` and `public/_headers` CSP (`font-src 'self' data:`).
- Added permanent AI governance rules in `AGENTS.md` and `.cursorrules` enforcing pre-work/post-work `docs/*.md` sync, typography locks, layout margins, and security gates.

## 2026-12-15 — MPC Questions v2 (`redesign-v2-local`)

### SEO, Bing Webmaster, LLM Discovery & Consent
- Added split KV/Edge-cached sitemaps (`/sitemap-index.xml`, `/sitemap.xml`, `/sitemap-static.xml`, `/sitemap-syllabus.xml`, `/sitemap-questions-{page}.xml` @ 500 URLs/chunk) in `cloudflare-worker/worker.js` and `scripts/generate-static-site.js`.
- Updated `public/robots.txt` for search, AdSense, and AI crawlers (`Googlebot`, `Bingbot`, `Mediapartners-Google`, `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`) while disallowing `/admin`, `/upload`, `/syllabus/upload`, `/donate`, and `/*?q=*`/`/*?page=*`.
- Enforced strict `<= 65`-char `<title>` formatting in `src/hooks/usePageMeta.ts` and Edge Bot Renderer, preserved single `<h1>` per page, and wired IndexNow verification (`/{INDEXNOW_KEY}.txt`) + cache purge webhook (`/api/webhooks/paper-approved`).
- Added `WebSite` (`SearchAction`) and `EducationalOrganization` (`name: "MPC Questions"`, square `logo-512.png`) JSON-LD, `public/site.webmanifest`, `favicon-96x96.png`, and `logo-512.png`.
- Added AI/LLM discovery endpoints (`/llms.txt`, `/llms-full.txt`, `/rss.xml`) and synced `CookieConsent.tsx`, `Privacy.tsx` (DPDP Act 2023 + 3 cookie categories), and `docs/SEO_AND_LLM_DISCOVERY.md`.

### Database & Security
- Scoped PostgreSQL schema strictly to **MPC Autonomous College, Baripada** (`departments` with 67+ official 2026–27 UG/PG/Diploma programmes, adaptive `semesters`, canonical 3-value `exam_types`, `question_papers` with `uq_question_papers_fingerprint` and auto-slug trigger).
- Removed all `competitive_*` and multi-college tables/RPCs.
- Fixed RLS on `question_papers`, `paper_images`, and `syllabi` (`fix_paper_images_pending_insert_rls`, `fix_paper_images_anon_rls_no_is_admin`, `respect_auto_approve_uploads_toggle`) so public uploads work cleanly with `auto_approve_uploads` and never leak `pending` rows or `uploaded_by_email`.
- Replaced loose search with 5-tier strict relevance ranking (`20261215020000_strict_ranked_search.sql`), intent/stopword parsing, acronym expansion, `pg_trgm >= 0.42` typo matching, and OCR `matched_snippet` highlights.

### Storage, Worker & Downloads
- Removed hardcoded upload tokens from `cloudflare-worker/worker.js`; split public Turnstile-protected uploads from JWT-authenticated admin uploads/deletes.
- Added 5-minute `SHA-256(token | remoteIp)` Turnstile caching in `MPC_KV` + isolate memory so multi-page uploads (`Page 1..12`) succeed cleanly.
- Added local R2 fallback redirect in `ENVIRONMENT === "local"` so local test uploads and production R2 assets both render on localhost.
- Replaced ZIP downloads with direct image downloads and client-side serial-wise `jsPDF` cohort bundles.

### Frontend, Search & Admin UI
- Preserved the `/` landing page (`Home.tsx`) with `${n - 1}+` archive counters (`286+`, `68+`).
- Built matching progressive viewport feeds (`PAGE_SIZE = 9` via shared `useIntersectionSentinel` and `ProgressiveLoadMoreButton`) on `/questions` (`QuestionPostCard`) and `/syllabus` (`SyllabusPostCard` with typographic cover placeholders).
- Fixed `Navbar.tsx` (`z-50` always pinned, restored glowing `NavbarSupportButton` / `NavbarHeartLink`, staggered 3-bar mobile toggle) and docked sticky filter bars cleanly below at `z-30`.
- Implemented desktop sticky left scan track on `/questions/:slug` (`PaperViewerPage.tsx`) and flat hairline-divided OCR panel (`ExtractedQuestionsSection.tsx`).
- Decoupled `draftQuery` from URL `?q=` updates (`500ms` pause / `Enter` / manual Search button) with 2-minute LRU caching and `AbortController`.
- Fixed `SelectDropdown.tsx` scroll-reset bug across all dropdowns.
- Removed public `/admin/syllabus` leaks and fabricated syllabus placeholder cards from `SyllabusCurriculumArticle.tsx`, restored Footer 6-click shortcut, and mounted the lazy 5-tab Admin Command Center at `/secure-mpc-mgmt-9x7k2`.

## 2026-12-28 · Local candidate

Added content audit and backup export, OCR guards, shared paper document, course routes, trust pages, analysis review and default-off ad eligibility. Removed unconditional AdSense loading. No changes to ads.txt. See docs/ADSENSE_AUDIT_RESULTS.md for verification scope.

## OCR visibility, 2 January 2027

Shared OCR display cleanup, two continuation links, optional post-OCR rebuilds and a 422-paper offline visibility test. No live data changes. See [results](docs/OCR_REVIEW_2027-01-01.md#ocr-visibility-follow-up-2-january-2027).

Local admin access now uses same-origin /api/access routes in Vite and the configured Worker in production. Login, recovery and password settings strip whitespace from email and password inputs. Existing passwords containing spaces require recovery.

Admin access follow-up. The local test widget returns example.com without an action. The Vite adapter accepts that verified test response only with loopback UI and loopback Supabase. The current local configuration targets hosted Auth, so actual login and recovery remain blocked until a dedicated matching Turnstile pair is configured. No production change.

2 January 2027. Local relay templates include HTML and plain text, IST event times and next steps. For configured admins, rejected login challenges are grouped per email per 15-minute window. Password failures notify on attempts 1, 3 and 5 per address and account window. Local Vite skips delivery writes. Run node scripts/test-mail-templates.mjs for previews. Automatic delivery is still pending.
