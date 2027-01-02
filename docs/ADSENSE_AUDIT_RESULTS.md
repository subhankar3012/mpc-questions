# AdSense content audit · 28 December 2026

## 2 January 2027 · local recheck

| Offline check | Before | After |
| --- | ---: | ---: |
| Approved URLs in the question sitemap | 422 | 422 |
| Identical static and Worker paper documents | 0 | 422 |
| Paper templates injecting an ad script before consent | Both | Neither |
| Missing internal destinations | 0 of 482 | 0 of 483 |

The old checker expected a pre element and missed existing static section text. The mismatch was real. The SSG had its own document, contributor fallback, ad script and no thin flag. Both paths now share the same rich transcription block. The visibility test verified 799 scan references and 62 unchanged verified source transcriptions. The independent SEO check compares complete responses, sitemap membership, internal paths and ad scripts. It found zero issues after the fix.

The fixture deliberately has no analyses. The last hosted check also recorded zero. All 422 papers have text and stay indexable. Only 249 reach 800 characters by the current HTML stripping rule. This alone grants no ad eligibility. Eight article pages were generated and no reviewer or last_reviewed values were found in the article dataset. Owner targets remain 380 published analyses and 15 reviewed guides. Verify deployed output, hydration and actual ad requests separately. No live requests in this recheck.

## Historical audit

## Scope and method

Read-only production Supabase queries matched the repository project. The private export is under backups/mpc-20261228-306b37e565.local/. The three JSON arrays were reconstructed in ID order. Their digests matched the database text before and after transfer. Snapshots and transfer fragments must remain private. Do not serve the repository root.

The live database has 421 papers, 417 approved and four rejected. The export contains 791 scans and zero paper_questions rows. Four potential duplicate groups contain 11 papers under the requested department, semester, exam type, exam year and paper code grouping. Similar codes, including missing codes, do not prove duplicate content. The only paper with zero scans is rejected. See audit.csv at repository root for flags. No data was removed or corrected.

## Before and after

| Metric | Baseline | Local candidate |
| --- | ---: | ---: |
| Approved paper URLs in local sitemap, exact set | 417 | 417 |
| Approved with extracted HTML | 152 | 152 |
| Approved with OCR including those with HTML | 282 | 282 |
| Approved without either text field | 135 | 135 |
| Generic scan fallback in generated papers | 135 | 0 |
| Explicit thin marker | 0 | 417 |
| Local Worker full document equals SSG | Different templates | 417/417 |
| Generated course and semester hubs | 0 | 68 |
| React routes containing an AdSlot | 8 | 3 |
| Eligible paper pages | Not gated by analysis | 0 |
| Reviewed guides with editorial records | 0 | 0 |

The build and Worker test use the exported approved rows, the public programme and syllabus metadata, and an empty published analysis set. No production migration or deploy was performed. Local verification found 545 unique internal anchor destinations including SPA utility routes. No missing destination in this set. This is not an HTTP status check. The validator compares the complete HTML bytes, not just headings.

### Confirmed mechanisms

- A. In the old SSG and Worker, absent rich HTML and absent OCR produced generic sentences. The exact public sentence matched the SSG fallback. It does not prove the Worker was on the production request path. All 135 approved missing records also lack image-level OCR. They span 258 scans. Pending is not a safe selection criterion because 26 pending records already contain text. The legacy batch used v1 joins and a broad OR. This explains why that script cannot safely process v2 rows, not why any specific historical upload lacked OCR.
- Another loss occurred after hydration. The React detail query read rich HTML but omitted ocr_text. There are 130 OCR-only papers and no structured question rows. The new fallback escapes plain OCR for React.
- B. Old crawlable SSG navigation linked home, questions, syllabus, docs and about. The Worker linked home, questions, syllabus and about. React had Question Bank, Syllabus and Upload. Its footer already linked Articles, Docs and Calculator. Both generated navs now include Articles, CGPA calculator and Handbook. Paper pages link course hubs. React and static home feature two guides.
- C. Original slots were Home, QuestionBank, SyllabusDirectoryPage, DocsHome, ArticlesPage, CgpaCalculatorPage, ArticleDetailPage and PaperViewerPage. Only the last three remain. The previous global script also loaded on pages without a slot. The new loader requires consent, an allowed URL, an enabled site setting and a slot. Disable Auto ads in the AdSense dashboard to prevent independent placements on client-side navigation.
- D. The author fallback was a fictitious Person and the edge publisher named the college. The independent archive now supplies organization metadata and optional contributor credit. Only admin_verified text carries the verification label. No contributor was inferred.

### Limits and evidence

Local outbound DNS failed for the Supabase Auth host, Worker and R2. The connected Supabase app allowed database reads. The shell could not perform authenticated Worker OCR, R2 HEAD checks, live sitemap equality or live Worker user-agent comparisons. Zero confirmed missing URLs does **not** mean zero broken URLs. All 791 HEAD statuses remain unknown. For 12 distinct departments, public search retrieval returned six scan-only documents and six unavailable responses. The local baseline had fallback on exactly those six retrieved pages. The latest table shows regenerated local pages alongside those earlier public observations. Search retrieval is not proof of a Worker response. Require X-Edge-Renderer: bot-html in the live test.

Nine separate original sample scan links opened as images. Review notes in scripts/scan-review.json are draft input only and require a matching OCR anchor. The Hindi AEC scan shows 2024 rather than database year 2026. Verify the Data Structure wording and the repeated Section B in Software Engineering. Do not normalise these silently.

No published analysis was simulated. The dry run identified 282 source texts, 186 with extracted topic candidates, 199 with exam-pattern evidence and 92 with possible approach hints. These numbers overlap. None of the 32 public syllabus descriptions contains unit text. Check linked PDFs before writing a mapping. The database has 152 approved raw OCR strings of at least 800 characters, so 90% analysis coverage does not imply 90% ad eligibility. This audit cannot establish Google's private review decision.

## Search Console inspection list

- [Data Structure (CC-104) · 2026](https://mpcquestions.com/questions/bca-sem-2-data-structure-um-ii-bca-cc-104-d-s-mid-semester-question-paper-2026-mpc-autonomous-college-1fd697)
- [Operating System (CC-105) · 2026](https://mpcquestions.com/questions/bca-sem-2-operating-system-um-ii-bca-cc-105-os-mid-semester-question-paper-2026-mpc-autonomous-college-25ef3a)
- [Object Oriented Programming Using Java (SEC-102) · 2026](https://mpcquestions.com/questions/bca-sem-2-object-oriented-programming-using-java-um-ii-bca-sec-102-mid-semester-question-paper-2026-mpc-autonomous-college-8ffb1c)
- [Entrepreneurship Development (MDC-1) · 2026](https://mpcquestions.com/questions/b-com-sem-1-entrepreneurship-development-um-1-mdc-1-e-d-mid-semester-question-paper-2026-mpc-autonomous-college-2d70c4)
- [Fundamentals of Entrepreneurship & E-Commerce (MDC-II) · 2025](https://mpcquestions.com/questions/b-com-sem-2-fundamentals-of-entrepreneurship-e-commerce-um-ii-fe-e-mdc-mid-semester-question-paper-2025-mpc-autonomous-college-042274)
- [Hindi · 2026](https://mpcquestions.com/questions/ba-eco-sem-1-hindi-aec-i-mid-semester-2026)
- [Hindi Core C-1 (Hindi Sahitya ka Itihas) · 2024](https://mpcquestions.com/questions/ba-hindi-sem-1-hindi-core-c-1-hindi-sahitya-ka-itihas-um-i-hin-c-1-mid-semester-question-paper-2024-mpc-autonomous-college-19661b)
- [Software engineering · 2026](https://mpcquestions.com/questions/bca-sem-3-software-engineering-cc-203-mid-semester-2026)
- [Indian Economy I (Major 1.2) · 2026](https://mpcquestions.com/questions/indian-economy-i-major-1-2-5d676a)

## Release checklist

1. Apply the additive migration in staging first. Test anonymous, signed-in student and admin permissions, stale edits, similar notes and rejected drafts. Configure the private Pages deploy hook in Worker secrets. Deploy Worker and Pages with live server environment and no snapshot variable. Check the production R2 hostname and never deploy the offline dist.
2. Run the live audit and small OCR batches from the trusted runner as documented in docs/UPLOAD_PIPELINE.md. Resolve flagged cases manually. Review and publish only grounded analysis in Content. Rebuild after publication.
3. Run scripts/verify-seo-content.mjs against the live deployment. Verify all 12 samples and resolve unknown HEAD responses. In Search Console use URL Inspection and Test Live URL for all nine links above, checking canonical, rendered questions, scans and links. Request indexing after corrections.
4. Reapply only when the project targets hold. At the current denominator this means at least 376 of 417 papers with published analyses, 15 reviewed guides, and a verified ad gate. Recompute against current approved count. Test with ads off and on, consent withdrawn, anonymous sessions, SPA navigation and 799/800-character boundaries. These are owner targets, not Google approval requirements.

## Latest run

~~~json
{
  "all": {
    "total": 421,
    "html": 152,
    "ocr": 282,
    "neither": 139,
    "noImages": 1,
    "status": {
      "pending": 165,
      "auto_extracted": 130,
      "admin_verified": 61,
      "completed": 65
    }
  },
  "approved": {
    "total": 417,
    "html": 152,
    "ocr": 282,
    "neither": 135,
    "noImages": 0,
    "status": {
      "auto_extracted": 130,
      "admin_verified": 61,
      "pending": 161,
      "completed": 65
    }
  },
  "duplicates": 4,
  "scans": 791,
  "structured": 0,
  "unconfirmed": 791,
  "confirmed404or410": 0,
  "localUrls": 417,
  "localMatch": true,
  "liveMatch": null,
  "fallback": 0
}
~~~

|Paper slug|Local|Public crawl sample|Worker article matches|
|---|---|---|---|
|ba-hin-sem-3-hindi-major-core-1-6-karyalayi-hindi-ug-iii-hindi-c-1-6-maj-mid-semester-2026|article|unavailable|unverified|
|ba-pol-sc-sem-5-political-science-minor-2-3-political-theory-ug-v-p-sc-c-2-3-minor-mid-semester-2026|article|unavailable|unverified|
|b-sc-geol-2nd-semester-mathematics-minor-2-1-um-ii-math-c-2-1-minor-2026-mid-sem-090be0|article|fallback|unverified|
|b-sc-bot-sem-5-basic-plant-physiology-core-xii-mid-semester-2026|article|unavailable|unverified|
|bca-sem-2-web-technology-um-ii-bca-sec-103-wt-mid-semester-question-paper-2026-mpc-autonomous-college-0bfbf7|article|fallback|unverified|
|mechanics-major-1-2-0d8c9c|article|fallback|unverified|
|mca-sem-2-database-management-system-practical-ca-2-6-semester-2026|article|unavailable|unverified|
|ba-geo-sem-5-geography-minor-2-3-population-geography-ug-v-geog-c-2-3-minor-mid-semester-2026|article|unavailable|unverified|
|cost-accounting-major-1-2-247700|article|fallback|unverified|
|ba-economics-sem-4-microeconomics-ii-um-iv-eco-c-1-8-maj-mid-semester-question-paper-2026-mpc-autonomous-college-2c16cc|article|fallback|unverified|
|b-sc-chem-sem-3-mdc-3-population-society-ug-iii-mdc-3-population-society-mid-semester-2026|article|unavailable|unverified|
|b-sc-zool-2nd-semester-quantitative-logical-thinking-us-ii-sec-q-lt-2026-regular-344052|article|fallback|unverified|
