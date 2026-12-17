# Repository AI Governance & Engineering Rules (`mpcquestions.com`)

Every AI agent working in this repository MUST follow these rules on every prompt, code edit, and pre-push check.

## 1. Mandatory Pre-Work & Post-Work Documentation Sync Rule

1. **Read Relevant Docs Before Editing:**
   Before making any architectural, UI, backend, search, upload, SEO, or database change, read the relevant specification files in `docs/`:
   - `docs/ARCHITECTURE_AND_DATABASE.md`
   - `docs/UI_DESIGN_SYSTEM.md`
   - `docs/UPLOAD_PIPELINE.md`
   - `docs/HYBRID_SEARCH_ENGINE.md`
   - `docs/ROUTING_AND_ADMIN_GUIDE.md`
   - `docs/SEO_AND_LLM_DISCOVERY.md`
   - `docs/SECURITY_AND_WAF.md`
2. **Keep Documentation Synchronized on Every Change:**
   On EVERY feature update, refactor, or pre-push commit, audit `README.md`, `CHANGELOG.md`, and all affected `docs/*.md` files and update them so documentation NEVER drifts out of sync with the live codebase.

## 2. Self-Hosted Cross-Device Locked Typography

- **Zero External Font CDNs:** Never add `fonts.googleapis.com`, `fonts.gstatic.com`, or any external font CDN `<link>`/`@import` to `index.html`, `src/`, or `public/_headers`.
- **Self-Hosted `@fontsource` Packages Only:** All fonts are bundled locally via `@fontsource/*` in `src/main.tsx` (emitted as `.woff2` assets in `dist/assets/`). Never use `local()` inside `@font-face` rules.
- **4 Locked Typographic Roles (`src/index.css` & `src/design-tokens.ts`):**
  - `--font-sans`: `'Plus Jakarta Sans', 'Noto Sans Oriya', sans-serif` (Primary UI, navigation, buttons, inputs, body copy, OCR paragraphs).
  - `--font-serif`: `'Newsreader', 'Noto Sans Oriya', serif` (Editorial page titles, Syllabus Document Sheet covers, `/about` and `/docs` article titles).
  - `--font-mono`: `'JetBrains Mono', monospace` with `font-variant-numeric: tabular-nums` (Paper codes, exam years, semester badges, file sizes, marks, stats).
  - `--font-odia`: `'Noto Sans Oriya', sans-serif` (Odia script support).
- **OEM / Device Font Lock:** Keep `font-family: var(--font-sans)` on `:root`, `html`, `body`, `font-synthesis: none`, and `button, input, optgroup, select, textarea, ::placeholder { font-family: inherit; }`. Never introduce raw `Arial`, `system-ui`, `Manrope`, `Inter`, or `Space Mono` overrides.

## 3. Protected Layout, UI & Design System Rules

- **Container Margin Lock:** Maintain the exact `Home.tsx` outer container width and horizontal padding (`max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px] px-3.5 sm:px-6 lg:px-8 xl:px-10`) consistently across `Navbar`, `Footer`, and every route.
- **Protected Navbar `Support` Button:** NEVER modify, restyle, or remove `NavbarSupportButton` / `NavbarHeartLink` (`src/components/GlowingHeart.tsx`) in `src/components/Navbar.tsx`.
- **Visual Language (`docs/UI_DESIGN_SYSTEM.md`):**
  - Tinted `#F7F7F4` canvas, `#FFFFFF` surfaces, `1px` hairline borders (`#D9DEE5` / `rgba(8, 28, 44, 0.08)`–`0.12`).
  - Sentence-case headings with medium/semibold weights (`500`–`600`) and crisp `-0.02em` letter-spacing.
  - Zero decorative emojis, zero em dashes in UI copy, zero purple-blue gradients, and zero `window.alert`, `window.confirm`, or `window.prompt` calls (use accessible `<Modal>` dialogs).

## 4. Security, Backend Separation & Build Verification

- **Strict Backend Separation:** Supabase (`supabase/`) is strictly for data storage, Auth, RLS, and read/search RPCs. Cloudflare Worker (`cloudflare-worker/worker.js`) is the sole backend engine for uploads, R2 storage, Turnstile, KV rate limiting, and webhooks.
- **Zero Client Secrets:** Never expose `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `R2_SECRET_ACCESS_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, or admin tokens in `src/`, `dist/`, `.env.example`, or any `VITE_*` variable.
- **Green Build Gate:** Always run `npx tsc --noEmit && npm run build` and verify exit code `0` before committing or pushing.
