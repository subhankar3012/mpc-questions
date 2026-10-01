# MPC Questions — Digital Examination Archive

Official digital repository for previous-year question papers, curriculum outlines, and academic examination sets for Maharaja Purna Chandra (Autonomous) College, Baripada, Odisha.

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion
- **Database & Auth**: Supabase PostgreSQL, Row Level Security (RLS), Supabase Auth
- **Storage Layer**: Cloudflare R2 (`mpc-questions-papers`)
- **Upload Worker**: Cloudflare Worker (`mpc-r2-upload.subhankardas1534.workers.dev`)
- **Image Pipeline**: Client-side lossless canvas conversion to WebP prior to R2 object archival
- **Downloads**: Structured multi-page WebP ZIP archives via JSZip

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
npm install
```

### Environment Configuration

Copy the example environment configuration:

```bash
cp .env.example .env
```

Configure your Supabase anon key and endpoints in `.env` (never commit private keys):

```env
VITE_SUPABASE_URL=https://wkrdiyrtylwyhuhumcik.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_R2_WORKER_URL=https://mpc-r2-upload.subhankardas1534.workers.dev
```

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

Build artifacts will be compiled to `dist/index.html`.

## Deployment

Configured for continuous deployment via Cloudflare Pages:
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **SPA Fallback**: Configured via `public/_redirects`

## License

Internal Academic Project — Maharaja Purna Chandra (Autonomous) College, Baripada.
