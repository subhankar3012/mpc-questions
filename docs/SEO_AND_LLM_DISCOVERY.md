# SEO, Bing Webmaster, LLM Discovery & Consent Architecture

This document defines the production search engine indexing, AI/LLM discovery, brand schema, and consent-gated AdSense architecture for **MPC Questions** (`https://mpcquestions.com`).

---

## 1. Zero-Downtime Split Sitemap Architecture
Implemented in `cloudflare-worker/worker.js` and mirrored by `scripts/generate-static-site.js` with KV caching (`s-maxage=86400`, browser `max-age=3600`):
- **`/sitemap-index.xml`** (and **`/sitemap.xml`**): `<sitemapindex>` pointing to static, syllabus, and paginated question sitemaps.
- **`/sitemap-static.xml`**: Core indexable pages (`/`, `/questions`, `/syllabus`, `/about`, `/articles`, `/articles/:slug`, `/cgpa-calculator`, `/docs`, `/docs/official-handbook/:slug`, `/contact`, `/privacy`, `/terms`). Utility forms (`/upload`, `/syllabus/upload`, `/donate`, `/admin/*`) and `?q=` URLs are excluded.
- **`/sitemap-syllabus.xml`**: Approved `/syllabus/:slug` canonical URLs with `<lastmod>`.
- **`/sitemap-questions-{page}.xml`**: Paginated approved `/questions/:slug` URLs (`500` records per chunk).

### Robots & Crawlers (`public/robots.txt` + Worker `/robots.txt`)
Explicitly allows `Googlebot`, `Bingbot`, `Mediapartners-Google`, `Google-adstxt`, `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, and `Google-Extended` across public routes, `/ads.txt`, `/llms.txt`, `/llms-full.txt`, `/rss.xml`, and favicon/manifest assets, while blocking `/admin`, `/upload`, `/syllabus/upload`, `/donate`, `/api/private`, `/*?q=*`, and `/*?page=*`. Declares `Sitemap: https://mpcquestions.com/sitemap-index.xml`.

---

## 2. Bing Webmaster Guidelines & IndexNow
- **Title Cutoff (`<= 65` Chars):** `formatPageTitle()` and `truncateSeoTitle()` in `src/hooks/usePageMeta.ts` (and `truncateSeoTitle()` in `cloudflare-worker/worker.js`) guarantee every `<title>` tag remains `<= 65` characters while keeping full descriptive titles inside each page's single `<h1>`.
- **Canonical & Indexability:** Every public route sets a self-referencing `<link rel="canonical">` and explicitly sets `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">` by default across `index.html`, `src/hooks/usePageMeta.ts`, and `scripts/generate-static-site.js`. `noindex, follow` is strictly limited to utility routes (`/upload`, `/syllabus/upload`, `/donate`, `/admin/*`), `404` / confirmed not-found detail records, active Maintenance Mode, and confirmed empty filtered searches (`hasLoaded && !loading && !error && results.length === 0`). Base `/questions` and `/syllabus` routes are never marked `noindex` while loading or on transient fetch errors.
- **IndexNow Verification & Ping:** `public/4eae9fc0d023896d04f4dd5215f12a60.txt` and Worker route `GET /{INDEXNOW_KEY}.txt` serve the verification key (`HTTP 200`). `POST /api/webhooks/paper-approved` purges all KV sitemap/LLM/RSS caches and submits newly approved URLs to `https://api.indexnow.org/indexnow` (logged in `ENVIRONMENT=local`).

---

## 3. Brand Name & Logo Identity
- **Site & Organization Schema:** `index.html`, `src/pages/Home.tsx`, `scripts/generate-static-site.js`, and the Edge Bot Renderer emit `WebSite` (`name: "MPC Questions"`, `SearchAction` -> `/questions?q={search_term_string}`) and `EducationalOrganization` (`name: "MPC Questions"`, square `logo`: `https://mpcquestions.com/logo-512.png`, `512x512`, `sameAs`: `["https://www.instagram.com/mpcquestions/"]`).
- **Favicons & Manifest:** Linked in `index.html` and `public/site.webmanifest`: `mpc-icon.svg`, `favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png`, `favicon-96x96.png`, `pwa-192x192.png`, `pwa-512x512.png`, and `apple-touch-icon.png`.

---

## 4. AI & Bot Discovery Without Sitemaps
- **`/llms.txt`**: Structured `llmstxt.org` guide listing institutional metadata, canonical entrypoints, live feeds, and active departments.
- **`/llms-full.txt`**: KV-cached Markdown feed of the latest 100 approved question papers (including Department, Semester, Exam Type, Year, Paper Code, URL, and OCR topic preview) plus approved syllabi.
- **`/rss.xml`**: KV-cached valid RSS 2.0 feed of the latest 50 approved papers and syllabi, referenced in `<head>` via `<link rel="alternate" type="application/rss+xml">`.
- **Edge Bot Renderer (`Vary: User-Agent`)**: Serves semantic HTML + JSON-LD + plain `<a href>` links directly from `cloudflare-worker/worker.js` for search and AI crawlers.

---

## 5. Cookie Consent, Legal Sync & Google AdSense
- **Google Consent Mode v2 (`index.html` & `src/lib/consentManager.ts`):** Defaults `analytics_storage`, `ad_storage`, `ad_user_data`, and `ad_personalization` to `'denied'`. Google AdSense (`ca-pub-6478099902530820`, `public/ads.txt`: `pub-6478099902530820`) loads asynchronously in `<head>` with Consent Mode v2 active (enabling crawler verification and non-personalized/limited ads by default, upgrading to personalized ads upon explicit opt-in), while Google Analytics (`G-RMJ6MGDPR3`) injects strictly after analytics consent.
- **Policy-Safe Ad Placement (`src/components/AdSlot.tsx`):** Zero-CLS (`min-h-[108px]`, `my-8`) container with `"Advertisement"` label, mounted strictly on content-rich routes (`/`, `/questions`, `/questions/:slug`, `/syllabus`, `/articles`, `/articles/:slug`, `/docs`, `/cgpa-calculator`) when content is loaded, and automatically suppressed on `/upload`, `/syllabus/upload`, `/donate`, `/contact`, `/privacy`, `/terms`, `/admin/*`, `404`, Maintenance Mode, loading skeletons, and `noindex`/zero-result screens.
- **CSP & Robots Compliance:** `public/_headers` permits `pagead2.googlesyndication.com`, `googleads.g.doubleclick.net`, `ep1/ep2.adtrafficquality.google`, `fundingchoicesmessages.google.com`, and `tpc.googlesyndication.com`; `public/robots.txt` explicitly allows `Mediapartners-Google` and `Google-adstxt` for public routes and `/ads.txt`.
- **Consent UI (`src/components/CookieConsent.tsx`):** Zero-CLS fixed hairline card + Preferences Modal covering **Strictly Necessary**, **Analytics & Performance**, and **Google Advertising & Partners**, persisted under `mpc_cookie_consent` in `localStorage` and reopenable anytime from **Cookie Settings** in `src/components/Footer.tsx`.
- **Legal Sync:** `src/pages/Privacy.tsx` documents all three cookie categories, Google opt-out links, and DPDP Act 2023 rights; `src/pages/Terms.tsx` documents educational fair-use and takedown procedures.
