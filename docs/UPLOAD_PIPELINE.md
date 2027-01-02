# Upload and R2 storage pipeline

## Current public `/upload` workflow (`src/pages/Upload.tsx`)

The `/upload` flow is a clean, deterministic **3-step mobile-first wizard** with automatic client-side WebP conversion and zero modal popups:

1. **Step 1 — Scans & Auto-WebP Queue (`src/components/upload/UploadScansStep.tsx`):**
   - Centered, responsive dashed dropzone (`min-h-[140px]` / expanded initial drop area that shrinks smoothly once pages are added) plus page-wide drag-and-drop.
   - Immediately converts selected JPG/PNG/WebP images client-side to EXIF-stripped WebP (`convertToWebp(file, 0.88, 2400)`, with fallback compression to `0.72, 1800`) enforcing a 10 MB raw input limit, 5 MB max compressed WebP size per page, and max 12 pages per paper.
   - Supports manual page reordering (Move Up / Move Down) and individual scan removal.
2. **Step 2 — Academic Metadata (`src/components/upload/UploadMetadataStep.tsx`):**
   - Unified searchable A–Z `SelectDropdown` for `Department / Programme *`, adaptive `Semester *` (`1..8` UG / `1..4` PG / `1..2` PGDCA), latest-to-oldest `Examination Year *`, `Subject / Paper Name *` (with `datalist` suggestions), `Paper Code (Optional)`, and 3-option `Exam Type *` (`Mid Semester`, `Practical`, `Semester`).
   - Runs a live debounced duplicate-paper check (`checkDuplicateQuestionPaper`) against `public.question_papers` before allowing Step 3.
3. **Step 3 — Review, Turnstile & Publish (`src/components/upload/UploadPreviewStep.tsx`):**
   - Shows live card preview, optional `Contributor Name`, optional `Notes`, and **Cloudflare Turnstile** (`TurnstileWidget`) right above `Submit Question Paper` (bypassed for authenticated admins).
   - Uploads WebP pages concurrently (3 at a time, 1 automatic retry, staged files retained on failure) via `uploadPaperPage()` (`POST /upload/paper-page`), then inserts `question_papers` + `paper_images` via `submitUpload()` (`src/services/uploadService.ts`).
   - Respects `site_settings.auto_approve_uploads` via RLS (`is_auto_approve_enabled()` + `can_attach_paper_image()`).
   - Confirmation screen shows two actions: **`See Question →`** (or `See Questions →` if pending) and **`Upload Another`**.

## Cloudflare Worker storage & security (`cloudflare-worker/worker.js`)

- **Public uploads (`/upload/paper-page`, `/upload/syllabus`):** Validated fail-closed via `verifyTurnstileFailClosed(env, token, remoteIp)` + magic-byte inspection (`WEBP`, `JPEG`, `PNG`, `PDF`) + IP rate limiting.
- **Multi-page Turnstile token caching:** Verified `SHA-256(token | remoteIp)` hashes are cached in `RATE_LIMIT_KV` (`turnstile_ok:<hash>`, 300s TTL) + isolate memory so multi-page uploads (`Page 1..12`) do not fail on Page 2+ with `timeout-or-duplicate`.
- **Admin uploads & deletes (`/upload/admin`, `DELETE /delete`, `DELETE /api/admin/*`):** Require a verified Supabase Admin JWT (`verifyAdminJwt`).
- **Local R2 fallback:** In `ENVIRONMENT === "local"`, `GET /*` serves locally uploaded objects from Wrangler R2 (`http://127.0.0.1:8787`) and redirects missing keys (`302`) to production R2 (`https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/<key>`).

## Admin-only server-side AI OCR (`POST /api/ocr`)

- Public student uploads do **not** run AI auto-fill or staging endpoints.
- Server-side Vision OCR (`POST /api/ocr`) is strictly gated behind Admin JWT (`verifyAdminJwt`) and uses `GEMINI_API_KEY` with `OPENROUTER_API_KEY` fallback in Worker Secrets for Admin Bulk OCR in `/admin/papers`.

## Guarded OCR and analysis runner

Use a trusted Node 22 runner with the private root environment. Required environment names are VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_R2_WORKER_URL, SUPABASE_SERVICE_ROLE_KEY for complete local backups only, ADMIN_EMAIL and ADMIN_PASSWORD for Supabase Auth. Confirm the production project and HTTPS Worker first. Never put private values in browser builds.

- node --env-file=.env scripts/audit-content.mjs --export creates versioned JSON backups under ignored backups/. Add --report for audit.csv and the latest report. Without flags the audit is read-only. HEAD outcomes other than 404/410 need individual review.
- node --env-file=.env scripts/process-content.mjs is a read-only preflight. With --apply it snapshots, authenticates, verifies the admin role, inserts up to ten missing drafts and then tries two approved missing-text papers. Use --drafts-only to skip OCR. Add --watch to poll hourly while running. Newly transcribed papers enter draft processing on the following pass. Stop on failure and inspect backups/ocr.local/failures.jsonl. Use only one runner.
- The low-level scripts/run-vision-ocr.mjs accepts a short-lived MPC_ADMIN_JWT and --snapshot=backups/...local. Default dry run. --apply requires matching source timestamps, missing text and no admin verification. Retries transient HTTP server failures, stores completed pages by storage key, and stops on rate limits. Only use immutable scan keys. OCR_BATCH defaults to 2 (maximum 5). OCR_DAILY_PAGES defaults to 10 attempted page requests per UTC day. Tune down for provider quotas. Worker model fallback may consume multiple provider calls. No free quota is guaranteed.
- Worker /api/webhooks/paper-approved accepts an authenticated rebuild request after saves. Configure PAGES_DEPLOY_HOOK as a Worker secret. Check actual Pages build completion and purge stale caches if needed. Retry via Content > Paper analysis after a failed request. OCR is automated text, never an admin verification.

## Background OCR Cron Worker (`cloudflare-worker/ocr-cron-worker/`)

- The checked-in schedule runs every five minutes with one approved paper per batch. Due pending jobs and stale ongoing jobs are eligible. The selector does not require empty OCR fields.
- The queue tracks pending, ongoing, done and failed separately from transcription verification. The Worker reads R2 scans, tries configured Gemini and OpenRouter providers and stores OCR HTML and processing details.
- A rate-limited provider may fall through to another configured model. If no fallback succeeds after a quota error, the Worker defers the job without incrementing its attempt count.
- See the [1 January 2027 review](OCR_REVIEW_2027-01-01.md) for open validation, concurrent-write and monitoring issues.
- Optional `POST /run-now` manual trigger is protected behind `env.CRON_SECRET` (`X-Cron-Secret` or `Authorization: Bearer`) using constant-time HMAC comparison.

## Local safety changes, 2 January 2027

Manage Papers stages each replacement under a random UUID. Existing scan keys use conditional R2 creation. POST /api/admin/scan-revisions requires an admin session, checks WebP metadata and sizes and accepts one replacement per current scan, up to 12. Existing OCR, verified rows, an active job or stale keys block activation. A failed or cancelled upload leaves staged files in storage. Keep them for reconciliation. The local Worker treats question-papers/ and papers/ as create-only. DELETE /delete returns 409 SCAN_RETAINED for exact keys and prefixes in both namespaces. Deleting a paper retains all objects, even unreferenced ones. Syllabus cleanup accepts only syllabus/ and syllabi/ keys. Metadata saves separately after the revision.

## OCR visibility, 2 January 2027

Only successful OCR batches with no more due work request a build when the cron Worker has the optional PAGES_DEPLOY_HOOK secret. No hook was configured or called during testing. See [results](OCR_REVIEW_2027-01-01.md#ocr-visibility-follow-up-2-january-2027).

The local Today queue links to a single pending upload by UUID. Pending reads join departments and report query errors separately from empty results. The focused screen hides bulk approval. Upload and review writes are unchanged.

## Database update, 2 January 2027

The scan history schema is installed. The guarded Worker remains local. Only the local R2 emulator was used. See [database verification](DB_VERIFICATION_20270102.md).
