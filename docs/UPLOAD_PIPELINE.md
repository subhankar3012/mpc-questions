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
   - Uploads WebP pages concurrently (3 at a time, 1 automatic retry, atomic rollback on failure) via `uploadPaperPage()` (`POST /upload/paper-page`), then inserts `question_papers` + `paper_images` via `submitUpload()` (`src/services/uploadService.ts`).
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

- Dedicated standalone Cloudflare Worker scheduled every 15 minutes (`*/15 * * * *`) to backfill OCR for approved `public.question_papers` rows missing `ocr_html` (`ocr_job_status = 'pending'`).
- Migration `supabase/migrations/20261231000000_ocr_cron_queue.sql` safely adds `ocr_html`, `ocr_job_status` (`pending`/`done`/`failed`), `ocr_attempts`, and `ocr_updated_at` without touching the existing `ocr_status` CHECK constraint (`pending`/`auto_extracted`/`admin_verified`), metadata, or R2 file URLs.
- Processes small batches (`BATCH_SIZE = 2`, clamped `1..3`), reads scans from the `MPC_PAPERS` R2 binding (with `R2_PUBLIC_BASE` fallback), calls `gemini-3.5-flash-lite` via `env.OCR_API_KEY`, and sanitizes output into UTF-8 semantic HTML supporting English, Odia, Hindi, and math/science symbols.
- On HTTP `429` or quota exhaustion, the batch aborts immediately without crashing, without incrementing `ocr_attempts`, and without marking rows `failed`.
- Optional `POST /run-now` manual trigger is protected behind `env.CRON_SECRET` (`X-Cron-Secret` or `Authorization: Bearer`) using constant-time HMAC comparison.

