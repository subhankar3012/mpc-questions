# Phase 3 Production Verification Report | 2 January 2027

Recorded after controlled live deployment and non-destructive verification across MPC Questions (`mpcquestions.com`) and the shared Portfolio Notifications Google Apps Script. No secrets, tokens, passwords, or private `/exec` URLs are recorded here.

## Deployment Versions

- **Supabase (`wkrdiyrtylwyhuhumcik`, PostgreSQL 17.6):**
  - Applied additive migration `supabase/migrations/20270102000300_admin_updates.sql` (`admin_updates`).
  - Applied defense-in-depth table grants on `public.admin_deliveries`: revoked all privileges from `anon`; revoked `INSERT/UPDATE/DELETE/TRUNCATE` from `authenticated`; retained `SELECT` (guarded by `read_mfa_deliveries`) and `service_role` insert/update.
- **Google Apps Script (`Portfolio Notifications`, shared deployment):**
  - Preserved existing `Code.gs` Portfolio handler (added only the 6-line `app==='mpc'` dispatch in `doPost`).
  - Added `MPC.gs` (`mpcRelay_`) as a separate isolated file.
  - Preserved `appsscript.json`, existing `uptimeCheck` trigger, `OWNER_EMAIL`, `APPS_SCRIPT_SECRET`, `SITE_ORIGIN`, `ADMIN_PATH`, and existing `/exec` deployment URL.
  - Added independent 32-byte `MPC_RELAY_SECRET` Script Property (deleted expired `hour.2026122719` log key to fit within the 50-row UI limit).
  - Updated existing Web app deployment to **Version 2** (`Add MPC relay handler`, `2 Jan 2027, 18:37 IST`).
- **Cloudflare Worker (`mpc-r2-upload`):**
  - Previous version: `c6b7efd9-d73b-4c08-adc5-553ae52afc36`
  - Intermediate safe deploy (flags OFF): `f8c9fb91-3645-4dcd-a84b-5f17039d1a18`
  - Initial flags-ON deploy: `01a1b514-d11d-420b-9658-d35998e9c4c7`
  - Active live version (after `.trim()` + `redirect:'manual'` fixes): **`8818be30-7220-4687-b269-d8edadaf5ee2`** (`*/5 * * * *`, startup `9 ms`)
  - Secrets verified (names only): `BRIDGE_UPLOAD_SECRET`, `TURNSTILE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `MPC_ADMIN_EMAILS`, `MPC_RELAY_URL`, `MPC_RELAY_SECRET`.
  - Production vars enabled: `MPC_MAIL_START_AT=2027-01-02T13:09:00.000Z`, `MPC_MAIL_ENABLED=true`, `MPC_DAILY_ENABLED=true`, `MPC_OPERATIONS_ENABLED=true`.
- **Cloudflare Pages (`mpc-questions`):**
  - Deployed `19c0ae2` (`main`).

## Live Event Delivery Proof (`public.admin_deliveries`, 2 Jan 2027)
All 7 real production events delivered with `state = 'sent'`, `attempts = 1`:
- `admin.login.new_device` (`19:14:18 IST`)
- `daily.digest:2027-01-01` (`19:15:18 IST`)
- `admin.logout` (`19:17:04 IST`)
- `admin.password.reset_requested` (`19:17:17 IST`)
- `admin.password.changed` (`19:18:27 IST`)
- `admin.login` (`19:19:02 IST`)
- `admin.logout` (`19:19:52 IST`)

## Root-Cause Bugs Fixed During Rollout
- **`redirect: 'error'` `TypeError` on Cloudflare Workers (`19c0ae2`):** Replaced with `redirect: 'manual'` across `admin-access.mjs`, `admin-updates.mjs`, `elastic.mjs`, and `publishing-events.mjs` (fixed login `503`, forgot-password recovery, and `admin_deliveries` inserts).
- **Defensive `.trim()` on secret env vars (`8f8ddd0`):** Protects against trailing CRLF from Windows PowerShell secret piping.
- **Apps Script `MPC.gs` + 50-row UI limit:** Added `MPC.gs` to `Portfolio Notifications`, removed expired `hour.2026122719` key, added `MPC_RELAY_SECRET`, and deployed **Version 2**.

## Verification Results

### 1. Offline & Isolated Rehearsal (Pre-Deploy)
- `node --test scripts/test-portfolio-relay.mjs scripts/test-admin-access.mjs scripts/test-p0-safety.mjs scripts/test-shared-scans.mjs`: **38 / 38 PASS** (`0` fail).
- `node scripts/test-mail-templates.mjs`: **16 / 16 templates PASS**.
- `npx tsc --noEmit`: **exit 0**.
- `node scripts/test-s02-local.mjs --analysis --admin-updates`: **8 / 8 PASS** (PostgreSQL 17.12 + Miniflare, repeat migration, trigrams, AAL1/phone denied, TOTP admin allowed, client delivery writes denied).

### 2. Live Database Verification (`wkrdiyrtylwyhuhumcik`)
- `verified_totp_factors`: `1` (existing owner authenticator preserved).
- `pg_trgm`: installed in `extensions`.
- New indexes: **`6 / 6`** (`mpc_delivery_due`, `mpc_delivery_recent`, `mpc_archive_filters`, `mpc_archive_ocr_log`, `mpc_archive_code_like`, `mpc_archive_slug_like`).
- Restrictive policies (`mpc_admin_must_use_totp`): **`19 / 19`** target tables.
- Delivery policy (`read_mfa_deliveries`): **`1 / 1`**.
- `supabase_realtime` publication includes `public.admin_deliveries`: **Yes**.
- Table grants on `public.admin_deliveries`: `anon SELECT = false`, `authenticated INSERT/UPDATE/DELETE = false`, `service_role INSERT/UPDATE = true`.
- Preserved live data: **`422` approved papers**, **`802` paper images**, **`32` syllabi**, **`0` historical deliveries**.

### 3. Live Relay & Automated Test Email
- `node scripts/check-mpc-relay.mjs --check`: **`Recipient proof and quota confirmed. Probe sends no email.`**
- `Portfolio/scripts/check-relay.mjs`: **`PASS relay signature, private settings, mail quota and replay check. No mail sent.`**
- `node scripts/check-mpc-relay.mjs --send-test mpc-first-qa-01`: **`Test delivery acknowledged. Verify inbox.`** (**Owner confirmed real Gmail inbox receipt on 2 January 2027 at ~18:42 IST.**)

### 4. Live Worker & Public Website Checks
- `GET https://mpc-r2-upload.subhankardas1534.workers.dev/health` → `HTTP 200`
- `OPTIONS /api/access/forgot` (`Origin: https://mpcquestions.com`) → `HTTP 204`, `ACAO=https://mpcquestions.com`
- `POST /api/access/forgot` (missing Turnstile token) → properly rejected `HTTP 400`
- Public pages (`/`, `/questions`, `/syllabus`, `/articles`, `/docs`, `/cgpa-calculator`) → all `HTTP 200`

### 5. Status & Remaining Items
- **Inbox receipt confirmation** for `[TEST] MPC Questions | Automated alert test` (`mpc-first-qa-01`) pending owner confirmation.
- **First real 21:00 IST daily digest** scheduled tonight (`2027-01-02 21:00 IST` / `15:30 UTC`) — verify after cutoff.
- **Phase 3 UI frontend deployment** (uncommitted working tree on `admin-batch0-review`) awaits explicit owner approval so Batch 3/4 WIP isn't accidentally shipped.
- **Real owner login / TOTP / forgot-password UI check** on `https://mpcquestions.com` awaits owner entering credentials privately.
- **Elasticsearch:** `PENDING` (no approved cluster configured; Supabase hybrid search + 6 new PostgreSQL indexes active).

## Rollback Instructions
- **Disable MPC mail immediately:** set `MPC_MAIL_ENABLED`, `MPC_DAILY_ENABLED`, `MPC_OPERATIONS_ENABLED` to `"false"` in `cloudflare-worker/wrangler.toml` and run `npx wrangler deploy --env production`.
- **Worker rollback:** revert to version `c6b7efd9-d73b-4c08-adc5-553ae52afc36` in Cloudflare Workers dashboard (preserving all 6 secrets).
- **Apps Script rollback:** in `Portfolio Notifications` → **Deploy → Manage deployments → Edit → Version: Version 1 → Deploy** (preserves the exact `/exec` URL and Portfolio functionality).
- **Database:** retain `public.admin_deliveries`, indexes, and restrictive `mpc_admin_must_use_totp` policies (never drop history or restore password-only access).
