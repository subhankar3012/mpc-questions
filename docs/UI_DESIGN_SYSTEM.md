# UI design system

The OCR monitor keeps queue counts separate from the “Recent 200 only” model sample. The latest completion uses the paper title. The log offers status filters, search, sort and page controls.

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
- Public navigation shares Question Bank, Syllabus and Upload between desktop and mobile. Preserve Search and the protected Support controls.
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

## Archive navigation and notes

Primary navigation keeps Question Bank, Syllabus and Upload. Paper pages show scans, optional published notes and related papers without course, syllabus or article recommendations.

The [admin batch tracker](MASTER_TODO.md#admin-redesign-batches) holds screenshot review and the design sequence. Batch 0 uses a neutral Not checked label for unmeasured service health. Only the current sidebar or drawer page gets aria-current="page". The sidebar switches to a drawer below 1024 px. One light tab row uses aria-pressed for the current subpage. On phones tab labels take priority over icons. See [navigation styles](../src/components/admin/navigation.css).

## Admin design scheme

Admin tokens live in [admin.css](../src/components/admin/admin.css), imported by the main stylesheet and scoped to the admin shell and its dialog portals. Canvas #F7F7F4, white surface, #D9DEE5 borders, #081C2C ink and #2563EB action colour. The shared spacing steps are 4, 8, 12, 16, 24 and 32 px. Cards use 12 px corners, controls 8 px and primary touch controls 44 px height. Retain the public typography contract above. Use sentence case on interface labels and preserve acronyms, codes and source content.

[AdminUI.tsx](../src/components/admin/AdminUI.tsx) provides Button (primary, secondary, quiet, danger), Input, Select, Tabs, Table, Badge, Card, Dialog, toast provider and hook, Skeleton, EmptyState and ErrorState. It reuses existing select, modal, toast and state components. Tabs stay query-driven and scroll the selected item into view. JobBadge maps ongoing to Running for display only. Done uses green, Pending amber, Failed red, Running blue and Unknown grey. Each has a text label and icon. RecordBadge preserves record-specific wording.

For local review run the offline build, then node scripts/test-admin-batch0.mjs with the isolated Chrome setup in HANDOFF.md. This regression script now writes to docs/admin-batch-3 and preserves the earlier images. It tests the rendered app against intercepted fixture requests. The script stubs unrelated route bodies and does not cover all service paths.

Today uses a compact action row, oldest-first queue with category links, three job cards and priority-sorted security activity. Publishing shows separate save, attempt and deployment rows. Missing events display “Not tracked” and read failures offer an individual retry. The two columns stack below 1151 px. [Scoped styles](../src/pages/admin/today.css).

## Phase 3 local changes

AccessCard uses a shared 432 px form for login, recovery and reset. Multiple enrolled authenticators expose a chooser. The reset page shows time remaining and password requirements. See [verification and rollout](PHASE_3_ACCESS.md).

Local admin access now uses same-origin /api/access routes in Vite and the configured Worker in production. Login, recovery and password settings strip whitespace from email and password inputs. Existing passwords containing spaces require recovery.
