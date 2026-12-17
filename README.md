# MPC Questions — Digital Examination Archive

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

- [Architecture and database schema](docs/ARCHITECTURE_AND_DATABASE.md)
- [UI design system](docs/UI_DESIGN_SYSTEM.md)
- [Upload & R2 storage pipeline](docs/UPLOAD_PIPELINE.md)
- [Hybrid two-layer search engine](docs/HYBRID_SEARCH_ENGINE.md)
- [Routing and admin guide](docs/ROUTING_AND_ADMIN_GUIDE.md)
- [SEO, Bing, LLM discovery & consent](docs/SEO_AND_LLM_DISCOVERY.md)
- [Release changelog](CHANGELOG.md)
