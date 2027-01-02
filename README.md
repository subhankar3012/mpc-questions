# MPC Questions — Digital Examination Archive

Latest owner direction, 2 January 2027. Antigravity handles live testing and deployment. Reuse the existing Portfolio Notifications Apps Script with owner-only delivery, a separate MPC signing secret and a scoped handler. The local bundle supersedes the separate project plan. No live send or release. [Antigravity mail handoff](docs/ANTIGRAVITY_MAIL_HANDOFF.md).

Phase 3 local checkpoint, 2 January 2027. Portfolio-style recovery, required TOTP, backup selection, alert queue, 21:00 IST digest, Realtime dashboard, database indexes and optional Elasticsearch are implemented locally. No new hosted changes. Keep release gates open for staging, real delivery, search freshness and device history. Batch 4 remains on hold. [Tests, migration order and rollback](docs/PHASE_3_ACCESS.md).

Local verification on 2 January 2027 restored shared paper HTML and removed unconditional ad scripts. The offline build matched 422 approved URLs, 422 transcriptions and 422 identical Worker responses. All 422 remain thin in the no-analysis fixture. The OCR monitor searches beyond 200 records. No release or data changes. See [audit](docs/ADSENSE_AUDIT_RESULTS.md).

Official digital question paper and syllabus repository for **Maharaja Purna Chandra (Autonomous) College, Baripada**, Odisha (`https://mpcquestions.com`).

## Stack overview

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, self-hosted `@fontsource` typography (`Plus Jakarta Sans`, `Newsreader`, `JetBrains Mono`, `Noto Sans Oriya`) (`src/`)
- **Student Guides & Tools:** Official 2026-27 College Handbook (`/docs`), 8 Student Guides (`/articles`), and NEP-2020 CGPA/SGPA Calculator (`/cgpa-calculator`)
- **Database & Auth:** Supabase PostgreSQL, Row Level Security (RLS), Supabase Auth (`supabase/migrations/`)
- **Object Storage & Edge Worker:** Cloudflare R2 (`mpc-questions-papers`), Cloudflare Worker (`cloudflare-worker/worker.js`)
- **Image Pipeline:** Client-side EXIF-stripped WebP conversion (`convertToWebp` in `src/services/storageService.ts`)
- **Downloads:** Direct individual WebP/image downloads + client-side serial-wise cohort PDF bundles (`jsPDF`)

## Local development

### Prerequisites
- Node.js 18+
- npm
- Cloudflare Wrangler CLI (for local Worker & R2 testing)

### Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure local/public environment variables:
   ```env
   VITE_SUPABASE_URL=https://wkrdiyrtylwyhuhumcik.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   VITE_R2_WORKER_URL=http://127.0.0.1:8787
   VITE_R2_PUBLIC_BASE=http://127.0.0.1:8787
   VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
   VITE_ADMIN_PATH=secure-mpc-mgmt-9x7k2
   VITE_SITE_URL=http://localhost:5173
   ```
3. **Secrets policy:** Never place `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `TURNSTILE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or R2 credentials in `.env.local` or any `VITE_*` variable. Keep all server secrets strictly in `cloudflare-worker/.dev.vars` (gitignored) locally and Cloudflare Worker Secrets in production.

### Commands
```bash
# Start frontend dev server (http://localhost:5173)
npm run dev

# Start local Cloudflare Worker & R2 simulator (http://127.0.0.1:8787)
cd cloudflare-worker && npx wrangler dev --local --port 8787

# Type-check & production build
npx tsc --noEmit
npm run build
```

## Documentation index

Read [HANDOFF.md](HANDOFF.md) for S02 migration order, rollback and S03 MFA testing. Run node scripts/test-s03-browser.mjs with the isolated Chrome setup described there. Start with the [prioritised master TODO](docs/MASTER_TODO.md) for the current work order and acceptance checks.

- [Architecture and database schema](docs/ARCHITECTURE_AND_DATABASE.md)
- [UI design system](docs/UI_DESIGN_SYSTEM.md)
- [Upload & R2 storage pipeline](docs/UPLOAD_PIPELINE.md)
- [OCR queue review, 1 January 2027](docs/OCR_REVIEW_2027-01-01.md)
- [Hybrid two-layer search engine](docs/HYBRID_SEARCH_ENGINE.md)
- [Routing and admin guide](docs/ROUTING_AND_ADMIN_GUIDE.md)
- [Admin workflow audit and proposed redesign](docs/ADMIN_WORKFLOW_AUDIT.md)
- [SEO, Bing, LLM discovery & consent](docs/SEO_AND_LLM_DISCOVERY.md)
- [Release changelog](CHANGELOG.md)

## AdSense readiness and offline validation

See [audit results](docs/ADSENSE_AUDIT_RESULTS.md), [batch operation](docs/UPLOAD_PIPELINE.md) and [editorial checklist](docs/EDITORIAL_BACKLOG.md). Node 22.23 was used locally. Apply the analysis migration before building from live Supabase. The offline test path uses MPC_TEST_SNAPSHOT pointing to a private snapshot directory with question_papers, paper_images, paper_questions, departments, public_syllabi and docs JSON arrays. It assumes no published analyses. Never publish a fixture build. Use a fresh CI workspace. Vite preserves local output files and verification flags stale paper routes. Keep production settings out of VITE_* except public endpoints, public identifiers and publishable keys.

## Local safety changes, 2 January 2027

For the January safety work, see [P0 checks](docs/MASTER_TODO.md#p0-verification-record-2-january-2027). Run `node scripts/test-p0-safety.mjs` without credentials. Run node scripts/test-shared-scans.mjs for local Worker retention tests. Set MPC_SCAN_INVENTORY to a private paper_images.json path to replay shared keys with mocked storage. On 2 January 2027 the owner authorised pending database changes. Supabase now has scan revision history, analysis review with ads off and publishing events. No Worker or frontend release, R2 operations or content edits. See [database verification](docs/DB_VERIFICATION_20270102.md).

## OCR visibility, 2 January 2027

With MPC_TEST_SNAPSHOT pointing to the local fixture used for the build, run node scripts/test-ocr-visibility.mjs to verify question text and scan references offline. See [results](docs/OCR_REVIEW_2027-01-01.md#ocr-visibility-follow-up-2-january-2027).

Admin archive queries use exact approved counts and 25-row server pages. See [admin batch review](docs/MASTER_TODO.md#admin-redesign-batches) for local screenshot fixtures and test scope.

The local [admin navigation](docs/ROUTING_AND_ADMIN_GUIDE.md#admin-navigation) groups existing routes into seven sections and supports Ctrl/Cmd+K search. Admin UI changes use the [scoped component library](docs/UI_DESIGN_SYSTEM.md#admin-design-scheme). See the [single redesign tracker](docs/MASTER_TODO.md#admin-redesign-batches) for screenshot review.

The local Today publishing card separates analysis saves, rebuild attempts and confirmed deployments. Missing events show “Not tracked”. Today groups pending uploads, paper issues and unread messages. Admins can open a single record or start an upload. Student navigation shows Question Bank, Syllabus and Upload alongside Search and Support.

Paper detail pages omit course, syllabus and article recommendations in React and shared paper HTML. Standalone URLs and previous-year papers remain available. Local only.

Local admin access now uses same-origin /api/access routes in Vite and the configured Worker in production. Login, recovery and password settings strip whitespace from email and password inputs. Existing passwords containing spaces require recovery.

Admin access follow-up. The local test widget returns example.com without an action. The Vite adapter accepts that verified test response only with loopback UI and loopback Supabase. The current local configuration targets hosted Auth, so actual login and recovery remain blocked until a dedicated matching Turnstile pair is configured. No production change. Use a dedicated development widget approved for localhost. Set VITE_TURNSTILE_SITE_KEY in ignored .env.local and TURNSTILE_SECRET_KEY in ignored cloudflare-worker/.dev.vars. Restart Vite and use http://localhost:5173. Keep secrets out of chat and client code. Do not use real credentials on a LAN HTTP address. Confirm the Supabase reset redirect separately before an authorised email test. See [Cloudflare test response](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

2 January 2027. Local relay templates include HTML and plain text, IST event times and next steps. For configured admins, rejected login challenges are grouped per email per 15-minute window. Password failures notify on attempts 1, 3 and 5 per address and account window. Local Vite skips delivery writes. Run node scripts/test-mail-templates.mjs for previews. Automatic delivery is still pending.
