# Security, Rate Limiting & Cloudflare WAF Architecture

## 1. Cloudflare Worker Edge Security (`cloudflare-worker/worker.js`)

### Tiered KV Sliding-Window Rate Limiting
| Route / Tier | Key | Limit | Window | Notes |
| :--- | :--- | :--- | :--- | :--- |
| Public Read / Search | `search` | `30–60 req` | `60s` | Backed by Edge/KV caches (`sitemap`, `llms`, `rss`, `/media/*`) |
| Paper Page Uploads (`/upload/paper-page`) | `upload_files` | `60 pages` | `15 min` (`900s`) | Supports up to 5 full 12-page papers/IP + Turnstile fail-closed |
| Syllabus PDF Uploads (`/upload/syllabus`) | `upload_syllabus` | `5 req` | `15 min` (`900s`) | Turnstile fail-closed + `%PDF-` magic bytes + 15 MB cap |
| Public Forms (`/api/public/contact`, `/report`, `/donation`) | `public_*` | `5 req` | `15 min` (`900s`) | Turnstile fail-closed + Service Role DB insert |
| Admin Mutations & OCR (`/api/admin/*`, `/api/ocr`, `/api/webhooks/*`, `/delete`) | `admin_mut` / `admin_ocr` | `15–30 req` | `60s` | Verified Supabase JWT + `is_admin` RPC |

All `429 Too Many Requests` responses emit `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset` headers.

### Binary Upload & Media Serving Hardening
- **Pre-buffer Size Cap:** `Content-Length` is checked before `request.arrayBuffer()` (`5 MB` paper WebP, `15 MB` syllabus PDF).
- **Strict Magic Bytes & Polyglot Filter:** Every upload verifies binary magic bytes (`RIFF....WEBP`, `JPEG`, `PNG`, `%PDF`) and rejects payloads containing `<script`, `<?php`, `<html`, `<svg`, `<!doctype html`, `onerror=`, or `onload=`.
- **Path-Traversal & Double-Extension Defense:** Public paper uploads only write to `question-papers/{id}/page-01..12.webp`; `.svg`, `.html`, `.js`, `.php`, `.exe`, `.zip`, and `..` are rejected.
- **Edge-Cached Safe Media Delivery (`/media/*`):** Uses `caches.default` + `ETag` + `304 Not Modified`, `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'; sandbox`.

---

## 2. Recommended Cloudflare Dashboard WAF & Rate Limiting Rules

Configure these rules in **Cloudflare Dashboard → Security → WAF** for `mpcquestions.com`:

1. **WAF Custom Rule 1 — Block Direct Non-Browser Scraper Bursts on APIs:**
   - Expression: `(http.request.uri.path matches "^/api/(upload|public)/" and cf.threat_score gt 20)`
   - Action: `Managed Challenge`
2. **WAF Custom Rule 2 — Protect Admin Path from Brute Force:**
   - Expression: `(http.request.uri.path starts_with "/secure-mpc-mgmt-9x7k2" and not ip.geoip.country in {"IN"})`
   - Action: `Managed Challenge` (optional if admins travel internationally, otherwise `Block` or `JS Challenge`).
3. **Cloudflare Rate Limiting Rule 1 — Edge Upload Flood Guard:**
   - Match: `http.request.uri.path matches "^/(upload|api/upload)/"` and `http.request.method eq "POST"`
   - Threshold: `20 requests per 1 minute` per IP → `Block` for `10 minutes`.
4. **Cloudflare Rate Limiting Rule 2 — Public Form Flood Guard:**
   - Match: `http.request.uri.path matches "^/api/public/"` and `http.request.method eq "POST"`
   - Threshold: `6 requests per 10 minutes` per IP → `Block` for `15 minutes`.
5. **R2 Bucket Lifecycle Rule (`mpc-questions-papers`):**
   - Optional cleanup rule on any stale temporary prefixes (`>= 1 day`).

---

## 3. Supabase Database Security (`supabase/migrations/`)

- **SQL Injection & ReDoS Protection:** All search RPCs (`rpc_search_question_posts`, `rpc_get_search_suggestions`) use parameterized SQL with zero dynamic `EXECUTE`, strip SQL `LIKE` wildcards (`%`, `_`, `\`), and cap search input at `120` characters in `clean_search_tokens()`.
- **Fixed `search_path`:** All helper and `SECURITY DEFINER` functions enforce `SET search_path = public, extensions` (or `public`).
- **Strict RLS:** `anon` has read-only access to `status = 'approved'` records; `uploaded_by_email`, pending drafts, `contact_submissions`, `question_paper_reports`, `admin_users`, and `admin_audit_logs` are inaccessible to `anon`. Admin checks verify against `public.admin_users` via `is_admin((SELECT auth.uid()))`, never mutable `user_metadata`.
