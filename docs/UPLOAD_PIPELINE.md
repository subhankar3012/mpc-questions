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
