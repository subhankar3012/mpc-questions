# Changelog (v2 Redesign)

## 2026-12-15 — MPC Questions v2 (`redesign-v2-local`)

### SEO, Bing Webmaster, LLM Discovery & Consent
- Added split KV/Edge-cached sitemaps (`/sitemap-index.xml`, `/sitemap.xml`, `/sitemap-static.xml`, `/sitemap-syllabus.xml`, `/sitemap-questions-{page}.xml` @ 500 URLs/chunk) in `cloudflare-worker/worker.js` and `scripts/generate-static-site.js`.
- Updated `public/robots.txt` for search, AdSense, and AI crawlers (`Googlebot`, `Bingbot`, `Mediapartners-Google`, `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`) while disallowing `/admin`, `/upload`, `/syllabus/upload`, `/donate`, and `/*?q=*`/`/*?page=*`.
- Enforced strict `<= 65`-char `<title>` formatting in `src/hooks/usePageMeta.ts` and Edge Bot Renderer, preserved single `<h1>` per page, and wired IndexNow verification (`/{INDEXNOW_KEY}.txt`) + cache purge webhook (`/api/webhooks/paper-approved`).
- Added `WebSite` (`SearchAction`) and `EducationalOrganization` (`name: "MPC Questions"`, square `logo-512.png`) JSON-LD, `public/site.webmanifest`, `favicon-96x96.png`, and `logo-512.png`.
- Added AI/LLM discovery endpoints (`/llms.txt`, `/llms-full.txt`, `/rss.xml`) and synced `CookieConsent.tsx`, `Privacy.tsx` (DPDP Act 2023 + 3 cookie categories), and `docs/SEO_AND_LLM_DISCOVERY.md`.

### Database & Security
- Scoped PostgreSQL schema strictly to **MPC Autonomous College, Baripada** (`departments` with 67+ official 2026–27 UG/PG/Diploma programmes, adaptive `semesters`, canonical 3-value `exam_types`, `question_papers` with `uq_question_papers_fingerprint` and auto-slug trigger).
- Removed all `competitive_*` and multi-college tables/RPCs.
- Fixed RLS on `question_papers`, `paper_images`, and `syllabi` (`fix_paper_images_pending_insert_rls`, `fix_paper_images_anon_rls_no_is_admin`, `respect_auto_approve_uploads_toggle`) so public uploads work cleanly with `auto_approve_uploads` and never leak `pending` rows or `uploaded_by_email`.
- Replaced loose search with 5-tier strict relevance ranking (`20261215020000_strict_ranked_search.sql`), intent/stopword parsing, acronym expansion, `pg_trgm >= 0.42` typo matching, and OCR `matched_snippet` highlights.

### Storage, Worker & Downloads
- Removed hardcoded upload tokens from `cloudflare-worker/worker.js`; split public Turnstile-protected uploads from JWT-authenticated admin uploads/deletes.
- Added 5-minute `SHA-256(token | remoteIp)` Turnstile caching in `MPC_KV` + isolate memory so multi-page uploads (`Page 1..12`) succeed cleanly.
- Added local R2 fallback redirect in `ENVIRONMENT === "local"` so local test uploads and production R2 assets both render on localhost.
- Replaced ZIP downloads with direct image downloads and client-side serial-wise `jsPDF` cohort bundles.

### Frontend, Search & Admin UI
- Preserved the `/` landing page (`Home.tsx`) with `${n - 1}+` archive counters (`286+`, `68+`).
- Built matching progressive viewport feeds (`PAGE_SIZE = 9` via shared `useIntersectionSentinel` and `ProgressiveLoadMoreButton`) on `/questions` (`QuestionPostCard`) and `/syllabus` (`SyllabusPostCard` with typographic cover placeholders).
- Fixed `Navbar.tsx` (`z-50` always pinned, restored glowing `NavbarSupportButton` / `NavbarHeartLink`, staggered 3-bar mobile toggle) and docked sticky filter bars cleanly below at `z-30`.
- Implemented desktop sticky left scan track on `/questions/:slug` (`PaperViewerPage.tsx`) and flat hairline-divided OCR panel (`ExtractedQuestionsSection.tsx`).
- Decoupled `draftQuery` from URL `?q=` updates (`500ms` pause / `Enter` / manual Search button) with 2-minute LRU caching and `AbortController`.
- Fixed `SelectDropdown.tsx` scroll-reset bug across all dropdowns.
- Removed public `/admin/syllabus` leaks and fabricated syllabus placeholder cards from `SyllabusCurriculumArticle.tsx`, restored Footer 6-click shortcut, and mounted the lazy 5-tab Admin Command Center at `/secure-mpc-mgmt-9x7k2`.
