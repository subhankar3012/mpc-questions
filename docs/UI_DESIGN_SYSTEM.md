# UI design system

## Visual tokens & surface hierarchy

- **Canvas & Surfaces:**
  - Archive/feed canvas: `#F7F7F4` (with `.bg-archive-grid` `24px` radial dot grid on page intro headers)
  - Card & control surfaces: `#FFFFFF`
  - Hairline borders: `#D9DEE5` / `rgba(8, 28, 44, 0.08)`–`0.12`
  - Primary brand ink: `#081C2C` / `#0F172A`
  - Active accent: `#2563EB` / `#1D4ED8`
- **Radii & Spacing:**
  - Outer cards: `rounded-[12px]` (feeds) / `rounded-xl`–`rounded-2xl` (wizard/admin)
  - Inputs & compact buttons: `rounded-[8px]` (`40px` desktop height, `44px` minimum mobile touch targets)
- **Typography (Self-Hosted Cross-Device Locked):**
  - Bundled locally via `@fontsource/*` in `src/main.tsx` (`.woff2` emitted in `dist/assets/`, zero external Google Fonts CDNs, zero `local()` fallbacks, `font-synthesis: none`, and `font-family: inherit` forced on all form controls and placeholders).
  - `--font-sans`: `'Plus Jakarta Sans', 'Noto Sans Oriya', sans-serif` (Primary UI, navigation, buttons, inputs, body copy `15px-16px`, `line-height: 1.6`, OCR paragraphs).
  - `--font-serif`: `'Newsreader', 'Noto Sans Oriya', serif` (Editorial page titles, Syllabus Document Sheet covers, `/about` and `/docs` article titles).
  - `--font-mono`: `'JetBrains Mono', monospace` with `font-variant-numeric: tabular-nums` (Paper codes, exam years, semester badges, file sizes, marks, stats).
  - `--font-odia`: `'Noto Sans Oriya', sans-serif` (Odia script support).
  - KaTeX `.katex-mathml` accessibility preserved as `sr-only`.

## Page layouts

### 1. Landing page (`/`, `src/pages/Home.tsx`)
- Preserves the original editorial Hero, `PaperStackVisual`, `StepFinder` (connected to `rpc_get_available_facets()`), Programme Directory (routing directly to `/questions`), and Archive Stats band.
- Home repository counters (`REPOSITORY SIZE`, `ACADEMIC PROGRAMMES`, `View All ... Programmes`) format values `> 1` as `${n - 1}+` (e.g., `286+`, `68+`).

### 2. Navigation shell (`src/components/Navbar.tsx` & `src/components/Footer.tsx`)
- **Always-pinned `z-50` Navbar:** Fixed height `58px` mobile / `68px` desktop (`max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1536px] px-3.5 sm:px-6 lg:px-8 xl:px-10`), `border-b border-[#D9DEE5]`, switching smoothly from `bg-[#F7F7F4]` to `bg-white/95 backdrop-blur-md shadow-xs` on scroll.
- **Navigation links:** `Question Bank`, `Syllabus`, `Upload` (no `/docs` in top header), Search trigger, original glowing `NavbarSupportButton` / `NavbarHeartLink` (`src/components/GlowingHeart.tsx`), and a staggered 3-bar mobile menu toggle (`#0F172A` / `#1D4ED8`).
- **Footer:** Restores the `© 2026 MPC Questions` 6-click desktop / 5-tap or 3s long-press mobile shortcut to `ADMIN_BASE_PATH`.

### 3. Question Bank (`/questions`) & Syllabus Directory (`/syllabus`)
- **Hybrid dotted-grid header:** `.bg-archive-grid`, `HOME / QUESTION BANK` or `HOME / SYLLABI`, bold `h1`, SEO description, and primary upload CTA (no AI badge pills).
- **Sticky filter bar (`top-[58px] sm:top-[68px] z-30`):** Docked cleanly underneath the `z-50` Navbar.
  - Desktop: single-row search bar with manual Search button + 4 inline searchable `SelectDropdown` controls (no count badges).
  - Mobile: slim `52px` row with search + `Filters` pill opening a slide-up drawer.
- **Shared progressive viewport feed:** Both `/questions` (`QuestionPostCard`) and `/syllabus` (`SyllabusPostCard` with typographic cover placeholders, zero images) share `PAGE_SIZE = 9`, `useIntersectionSentinel` (`src/hooks/useProgressiveFeed.ts`), and `ProgressiveLoadMoreButton` (`src/components/ProgressiveFeedFooter.tsx`), with count-free `All archive`, `Saved`, `Recent`, and `All syllabi` tabs.

### 4. Individual Question Viewer (`/questions/:slug`, `src/pages/PaperViewerPage.tsx`)
- **Desktop (`lg+`) sticky viewer track:** `lg:grid lg:grid-cols-12 lg:items-stretch` with left `lg:col-span-6` containing a `lg:sticky lg:top-[84px] lg:self-start` swipeable post viewer + `⋮` report menu + `Download` / `Share` / `Save` action bar, staying pinned while scrolling long OCR questions on the right and naturally releasing at the bottom.
- **Right OCR panel (`src/components/ExtractedQuestionsSection.tsx`):** Flat hairline-divided question typography with KaTeX math rendering and copy-all button (no bulky shadow box or dashed placeholder).
- **Dual download options:**
  1. `Download this paper (Image)` — direct individual WebP download(s).
  2. `Download full bundle (PDF)` — gathers approved papers matching `(department_id, semester, exam_type, exam_year)`, sorts by `paper_code`, and generates a serial-wise combined PDF via lazy `jsPDF`.
