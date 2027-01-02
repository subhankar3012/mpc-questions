# OCR review, 1 January 2027

**Status** Open findings. This review made no production changes.

## Live database at 18:31 IST

The read-only Supabase query at 13:01:12 UTC counted approved question papers by ocr_job_status. These figures describe that instant. The queue continues to move.

| Queue state | Papers | Detail |
| --- | ---: | --- |
| Done | 241 | 152 had HTML in the December baseline. 89 had model telemetry. |
| Pending | 181 | 49 already had plain text. 132 lacked both plain text and extracted HTML. |
| Ongoing | 0 | No active row at sampling time. |
| Failed | 0 | No failed row at sampling time. |
| Total approved | 422 | Four rejected records were excluded. |

Compared with the 28 December backup, 81 of the 89 model-processed papers already had plain text and eight previously had neither field. Of the 135 previously blank papers, 127 remained blank. Five new blank papers brought that total to 132. All 152 existing HTML hashes matched, including the 61 records that retained admin verification. All 89 model-processed records had as many OCR page sections as scan rows. These checks do not establish transcription accuracy.

## Reproduced in isolated Worker tests

Tests invoked the scheduled handler in cloudflare-worker/ocr-cron-worker/src/index.js with simulated R2, model and Supabase responses. No production rows were patched. The observed overwrite occurred only in the simulation.

| Priority | Test and observed result | Required regression check |
| --- | --- | --- |
| Critical | A Gemini MAX_TOKENS response containing 24 characters was saved as done. | Reject incomplete provider stop reasons and leave public fields unchanged. |
| Critical | A response containing only PAGE:1 became empty after cleanup but was marked done. | Validate each cleaned page and the assembled paper before saving. |
| Critical | An admin saved verified text between selection and completion. The ID-only final PATCH replaced it. | Require the same claim and revision, approved status, no admin verification and empty target fields at write time. Treat zero affected rows as a conflict. |
| High | Two simultaneous invocations each called the model for the same paper. | Claim a row atomically before processing. A second runner must skip it. |

The quota test returned the paper to pending. Repeat with every configured fallback exhausted and check the retry time and attempt count.

## Operational follow-up

- The monitor in src/pages/admin/OcrMonitorPage.tsx fetches 200 detail rows. Summary counts use a separate view. Test search and model totals against the entire queue after pagination.
- No direct Pages rebuild call was found in the cron success path. Check for an external deployment hook and compare public HTML with a newly completed row before assuming freshness.
- Recheck the two Page 1 labels on [Plant Ecology and Phytogeography](https://mpcquestions.com/questions/b-sc-bot-sem-4-plant-ecology-phytogeography-us-iv-bot-maj-i-p-9-semester-2026) and the echoed Line 1 PAGE marker in Entrepreneurship and E-Commerce plain text. Local cleanup changes do not establish that historical records have been corrected.
- The queue migration contains a DROP CONSTRAINT statement. Review it against the additive-only rule before any rerun. Do not rewrite previously verified content.

## Local safety changes, 2 January 2027

Queue selection, claims and conditional completion require approved, unverified rows with null or empty OCR text, OCR HTML and extracted HTML. Claim precedes image loading. A lost claim prevents retry, pause and failure writes too. Protected pending items need manual review. The January 2 backup showed one pending approved paper.

## OCR visibility follow-up, 2 January 2027

- Supabase anonymous read returned 422 approved papers, 422 distinct slugs with nonempty extracted HTML and 799 linked scan records. The four rejected papers were excluded. The separate paper_questions table is empty. The viewer reads the paper's own HTML. The fresh three-table backup in ignored backups/mpc-20270102-a3154348.local matched DB checksums.
- Of 18 priority public URLs, the web reader returned eight scan-only snapshots, five with text and five inaccessible to that reader. These are sampled crawler results of different ages. They do not establish current browser status. The local Worker previously depended on the absent paper_analysis table, and the cron did not trigger static regeneration.
- The local display filter changed 47 automatic transcriptions. It handles 44 papers containing PAGE directives, escaped layout tags, and one runaway formula where the remaining questions could be matched to existing plain OCR. Plain OCR may omit options. Keep scans as the reference. All 62 verified inputs were unchanged.
- Two checked spreads link the preceding paper to its printed page 4 on the left of the next upload. See [Botany 1.1 continuation](https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/question-papers/41a8c1e1-deea-4efb-b868-7774288d04ec/page-03.webp) and [EVS continuation](https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/question-papers/570550e2-bbc4-43b7-b6bb-5017d467c334/page-03.webp). Shared storage folders alone do not prove a link. Hindi Core 7 (2024, cd8b31) jumps from printed page 1 to 3. Leave the absent scan alone. Numbering gaps alone do not establish missing content.
- Offline test with MPC_TEST_SNAPSHOT set to the fresh folder used December department, syllabus and docs fixtures. Run node scripts/test-ocr-visibility.mjs after building. Both static HTML and mocked Worker returned text on 422 pages with all 799 scan references, including when analysis returned 404. Tests check references and formatting, not full OCR accuracy or remote image availability.
- No deployment. After an authorized release, rebuild once from live data for already completed jobs. Future successful OCR batches can request a Pages build when no due jobs remain if the cron Worker has PAGES_DEPLOY_HOOK configured as a secret. Check build status on an unconfirmed request. Idle polls do not trigger builds.
