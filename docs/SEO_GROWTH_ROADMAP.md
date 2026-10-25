# MPC Questions: Strategic SEO Audit & Growth Roadmap

> **Audit Period**: 2026-09-30 to 2026-10-21  
> **Source**: Google Search Console Performance Export & Live Telemetry  
> **Production Site**: https://mpcquestions.com  
> **Status**: Approved Baseline Plan

---

## 1. Executive Summary & GSC Performance Baseline

In its first three weeks of indexing, **MPC Questions** demonstrated exceptionally strong organic search metrics. The average click-through rate (CTR) of **14.4%** significantly exceeds typical educational benchmarks (2.5%–4.5%), indicating high relevance and brand intent among students of Maharaja Purna Chandra (Autonomous) College, Baripada.

| Metric | Recorded Value | Evaluation & Target |
| :--- | :--- | :--- |
| **Total Clicks** | **57** | Baseline (Target: 500+ clicks/month within 90 days) |
| **Total Impressions** | **397** | Crawling and indexation ramping up across 528 sitemap URLs |
| **Average CTR** | **14.4%** | Excellent student engagement (Target: Maintain > 12%) |
| **Average Position** | **7.0** | Top 10 first-page average (Target: Top 3 for brand/course terms) |
| **Primary Geography** | **98.2% India** | 56 clicks originated from local students in India |
| **Primary Device** | **77.2% Mobile** | 44 mobile clicks vs 12 desktop clicks (Mobile-first priority) |

---

## 2. Top Keyword & Query Insights

### High-Intent Winning Queries
- `mpc autonomous college previous year question paper` (Pos 3.46, CTR 30.77%, 4 clicks, 13 imp)
- `mpc questions` (Pos 2.0, CTR 100%, 1 click)
- `mpc exam` (Pos 8.71, 7 imp)
- `mpc paper` (Pos 7.0, 5 imp)
- `mpc question paper` (Pos 8.0, 5 imp)

### Untapped Demand & Content Gaps
1. **Syllabus Searches (`mpc autonomous college syllabus` - Pos 9.67)**:
   - Students are actively searching for syllabus alongside question papers.
   - The repository already contains **25 course syllabus PDFs** in `syllabus_pdfs/`. Connecting these to course landing pages will immediately capture this unserved search volume.
2. **Local Institution Queries (`baripada mpc autonomous college`, `mpc college baripada`)**:
   - Students searching for the college generally are discovering MPC Questions. Enhancing college entity schema and descriptive landing pages will boost visibility.
3. **Course-Specific Demand**:
   - High traffic recorded for **M.Sc Physics (Sem 1 & 4)**, **UG English**, **M.Sc CS**, **M.Com**, **B.Sc ITM**, **BCA**, and **PMIR**.

---

## 3. Technical SEO Audit: Identified Bottlenecks

### ⚠️ Issue A: Apex Domain vs `www` Cannibalization (Domain Split)
- **Data Evidence**:
  - `https://www.mpcquestions.com/`: 18 clicks, 119 impressions
  - `https://mpcquestions.com/`: 14 clicks, 28 impressions
  - `http://mpcquestions.com/`: 1 click, 3 impressions
- **Root Cause**: Cloudflare Pages `_redirects` handles path redirects on the same origin, but does not intercept cross-origin host variations (e.g. `www.` to non-www).
- **Impact**: Domain PageRank is divided between two hostnames, causing internal competition and diluted link equity.

### ⚠️ Issue B: Trailing Slash Duplication
- **Data Evidence**: Google indexed both `/years/2025` (14 imp) and `/years/2025/` (4 imp), as well as variations on `/question-papers/` and `/questions/`.
- **Root Cause**: Server responds 200 OK to both trailing slash and non-trailing slash routes without canonical enforcement.

### ⚠️ Issue C: Uncanonicalized Query Parameter Indexation
- **Data Evidence**:
  - `/courses/msc-physics?semester=4`
  - `/courses/msc-cs?semester=2`
  - `/questions?year=2025`
- **Root Cause**: Filtered faceted navigation URLs were crawled by Googlebot instead of canonical clean paths (`/colleges/mpc-autonomous-college/courses/msc-physics/semester/4`).

---

## 4. Multi-Phase Growth Roadmap

### Phase 1: Technical SEO Hardening (Week 1)
- [ ] **Cloudflare 301 Apex Redirect**:
  - In Cloudflare Dashboard $\rightarrow$ Rules $\rightarrow$ Redirect Rules:
    - Condition: `(http.host eq "www.mpcquestions.com")`
    - Action: Dynamic 301 Redirect to `concat("https://mpcquestions.com", http.request.uri.path)`
  - Enforce "Always Use HTTPS" and HSTS.
- [ ] **Canonical URL Normalization**:
  - Verify every SSG prerendered page in `scripts/generate-static-site.js` contains a strict `<link rel="canonical" href="https://mpcquestions.com/..." />` without trailing slash.
- [ ] **Query Parameter Handling**:
  - Add `<meta name="robots" content="noindex, follow" />` dynamically when client-side query parameters are present, or ensure canonical strictly points to base route.

### Phase 2: Syllabus & Course Content Integration (Week 2)
- [ ] **Syllabus Directory & Viewer**:
  - Upload the 25 existing syllabus files from `syllabus_pdfs/` to Cloudflare R2 bucket (`syllabus/...`).
  - Create `/courses/:slug/syllabus` route and embed an interactive syllabus viewer/download button on each course page.
  - Target keyword: `MPC Autonomous College [Course] Syllabus PDF Download`.
- [ ] **Semester Hub Pages**:
  - Expand canonical pages for `/courses/:courseSlug/semester/:semNumber` with subject listings and previous question papers.

### Phase 3: Meta Tags & Structured Data (Schema.org) (Week 3)
- [ ] **Title Tag Formula Overhaul**:
  - Question Paper: `{Subject Name} {Year} Question Paper PDF | MPC Autonomous College Baripada`
  - Course: `{Course Name} Previous Year Papers & Syllabus | MPC College Baripada`
  - College: `MPC Autonomous College Baripada Previous Year Papers Archive`
- [ ] **Schema.org Rich Snippets**:
  - Add `Course` and `EducationalOccupationalCredential` schema to course pages.
  - Add `DigitalDocument` / `LearningResource` schema for each question paper download.
  - Implement `BreadcrumbList` schema to provide rich Google search breadcrumbs.

### Phase 4: Mobile Optimization & Core Web Vitals (Week 4)
- [ ] **Mobile-First PDF Reader**:
  - Since 77% of users are on mobile devices, optimize mobile PDF preview modal with touch pinch-to-zoom and direct one-tap download.
- [ ] **Core Web Vitals**:
  - Ensure Largest Contentful Paint (LCP) is under 1.8s on 4G mobile connections.
  - Preconnect to CDN/R2 endpoints for fast image and PDF fetching.

### Phase 5: Re-Indexing & Continuous Monitoring
- [ ] Submit updated clean `sitemap.xml` directly in Google Search Console.
- [ ] Request re-indexing of top 10 course pages in GSC URL Inspection tool.
- [ ] Track weekly impressions and clicks in GSC to measure migration from `www` to non-www.

---

## 5. Progress Tracking Matrix

| Initiative | Priority | Expected Impact | Target Completion | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Cloudflare 301 Apex Redirect** | P0 (Critical) | Consolidates 100% PageRank | Immediate | Pending Cloudflare Rule |
| **Canonical URL Standard** | P0 (Critical) | Eliminates duplicate indexing | Immediate | Active in SSG |
| **Syllabus Integration (25 Courses)** | P1 (High) | +150–300 clicks/month | Phase 2 | Assets in `syllabus_pdfs/` |
| **Optimized Meta Titles** | P1 (High) | CTR increases from 14% to 20%+ | Phase 3 | Planned |
| **Schema.org Rich Snippets** | P2 (Medium) | Search result star/breadcrumb badges | Phase 3 | Planned |
| **Mobile PDF Performance** | P2 (Medium) | Lower bounce rate, higher retention | Phase 4 | Planned |
