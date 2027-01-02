# Security, Rate Limiting & Cloudflare WAF Architecture

Latest owner direction, 2 January 2027. Antigravity handles live testing and deployment. Reuse the existing Portfolio Notifications Apps Script with owner-only delivery, a separate MPC signing secret and a scoped handler. The local bundle supersedes the separate project plan. No live send or release. [Antigravity mail handoff](ANTIGRAVITY_MAIL_HANDOFF.md).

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
   - Exclude question-papers/ and papers/ from expiry, including staged versions. Check deployed rules separately. Optional cleanup rule on other temporary prefixes (`>= 1 day`).

---

## 3. Supabase Database Security (`supabase/migrations/`)

- **SQL Injection & ReDoS Protection:** All search RPCs (`rpc_search_question_posts`, `rpc_get_search_suggestions`) use parameterized SQL with zero dynamic `EXECUTE`, strip SQL `LIKE` wildcards (`%`, `_`, `\`), and cap search input at `120` characters in `clean_search_tokens()`.
- **Fixed `search_path`:** All helper and `SECURITY DEFINER` functions enforce `SET search_path = public, extensions` (or `public`).
- **Strict RLS:** `anon` has read-only access to `status = 'approved'` records; `uploaded_by_email`, pending drafts, `contact_submissions`, `question_paper_reports`, `admin_users`, and `admin_audit_logs` are inaccessible to `anon`. Admin checks verify against `public.admin_users` via `is_admin((SELECT auth.uid()))`, never mutable `user_metadata`.

## Content processing

Keep backups/, local OCR cache, credentials and service keys private. Only the Worker holds PAGES_DEPLOY_HOOK. The approval webhook requires a valid admin JWT or its configured private webhook credential. Review operations require admin RLS. Anonymous analysis reads are limited to published display columns. Do not expose a service token to the React application.

## Local safety changes, 2 January 2027

Admin Worker requests check a live Supabase identity and role. The local Worker requires a future integer exp and an explicit factor array. Verified factors require AAL2. An empty array permits AAL1 for an otherwise authorized user. Missing factors and contradictory AAL2 without verified factors are denied. Verify this contract in isolated staging before rollout. Bridge credentials are accepted only by the admin upload branch of verifyAdminJwt. Direct database permissions need their own assurance checks. The current live is_admin function does not enforce AAL.

## Database update, 2 January 2027

The editor check applies to analysis review and event visibility. Existing admin policies are unchanged. New history grants explicitly override broad hosted default permissions. See [database verification](DB_VERIFICATION_20270102.md).

## Phase 3 local changes

Turnstile action checks and Worker limits cover sign-in and recovery. The workspace requires a verified TOTP session. A phone-only AAL2 session is rejected. See [verification and rollout](PHASE_3_ACCESS.md).

Local admin access now uses same-origin /api/access routes in Vite and the configured Worker in production. Login, recovery and password settings strip whitespace from email and password inputs. Existing passwords containing spaces require recovery.

Admin access follow-up. The local test widget returns example.com without an action. The Vite adapter accepts that verified test response only with loopback UI and loopback Supabase. The current local configuration targets hosted Auth, so actual login and recovery remain blocked until a dedicated matching Turnstile pair is configured. No production change.

2 January 2027. Local relay templates include HTML and plain text, IST event times and next steps. For configured admins, rejected login challenges are grouped per email per 15-minute window. Password failures notify on attempts 1, 3 and 5 per address and account window. Local Vite skips delivery writes. Run node scripts/test-mail-templates.mjs for previews. Automatic delivery is still pending.
