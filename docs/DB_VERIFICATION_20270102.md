# Database verification | 2 January 2027

The owner requested the pending database changes after Batch 3. This supersedes the earlier local-only status for these three migrations only. No deployment, commit, push or live content mutation was performed.

| Order | Local SQL file | Hosted migration | Verified result |
| --- | --- | --- | --- |
| 1 | [20270102000100_scan_revisions.sql](../supabase/migrations/20270102000100_scan_revisions.sql) | 20270102111004 scan_revisions | RLS on. Anonymous and authenticated users cannot read history or execute the revision function. Service role can append and execute, with no history read, update or deletion grant. Zero revisions. |
| 2 | [20261228090000_paper_analysis.sql](../supabase/migrations/20261228090000_paper_analysis.sql) | 20270102111242 paper_analysis | Queue and guard available. Zero analyses, ads off. Anonymous readers cannot access the queue or reviewer identifiers. An authenticated role without a session received no queue rows. |
| 3 | [20270102000200_publishing_events.sql](../supabase/migrations/20270102000200_publishing_events.sql) | 20270102111520 publishing_events | Append-only service events, no anonymous reads or client writes. Zero events. |

The connector assigns migration versions. Match the names and IDs above before a future CLI reconciliation. Do not replay the directory, clean schema, old OCR migration or these already applied files against production.

## Data checks

The ignored private snapshot in backups/ari-1798888037348.local was reconstructed from the previous snapshot after all three current database aggregates matched byte counts, MD5 and row counts. The files were reread into an in-memory SQLite database with primary keys and no orphan image rows. Final database checksums for all three tables still matched. Counts were 426 papers, 422 approved with extracted HTML, 62 verified, 802 scan rows, 772 distinct keys, 30 shared keys and zero paper_questions. This is a row backup only. No R2 lifecycle, retention or object-byte backup is implied.

## Repeat locally

- Run node scripts/test-s02-local.mjs --analysis with the existing ignored scratch/s02-lab dependencies. Use the lab folder for TEMP and TMP. Synthetic PostgreSQL 17.12 and a fresh local Miniflare bucket passed forced history insert and page update failures, stale saves, compensating revision, byte comparisons and permission checks with hosted-style default grants. Hosted PostgreSQL is 17.6. Local role fixtures also tested guard replay, MFA, source hashes, stale updates, private drafts, review, similarity rejection and event evidence.
- With MPC_SCAN_INVENTORY pointing to the backup paper_images.json, node --test scripts/test-p0-safety.mjs scripts/test-shared-scans.mjs passed 24 tests, including mocked hook results and shared objects.
- npx tsc --noEmit and npm run build passed with MPC_TEST_SNAPSHOT set to backups/mpc-20270102-a3154348.local. node scripts/test-ocr-visibility.mjs passed 422 static pages, 422 simulated Worker pages and 799 approved scan references. The supporting department, syllabus and docs fixtures are older. Never deploy this offline build.
- node scripts/test-s03-browser.mjs passed six simulated auth cases. node scripts/test-admin-batch0.mjs --verify-only passed 34 route variants, Today queues, outages, navigation and responsive checks. Screenshots from this repeat go to scratch to preserve the original Batch 3 evidence.

## Remaining boundaries and rollback

- S02 stays open. Before releasing the guarded Worker and then UI, verify storage access and retention on authorised disposable hosted fixtures. Do not mutate production papers for tests. Follow [scan rollback](../HANDOFF.md#rollback-plan).
- S03 stays open. The new editor check uses the current admin identity and AAL2 for enrolled accounts. This does not harden older is_admin policies globally. Check hosted login, factor responses and privileged operations in staging.
- Review.tsx requests explicit permitted columns. No real admin signed in for these checks. Verify PostgREST with a real editor on staging. Keep ads disabled. No articles or study notes were generated.
- Worker code for logging hook attempts and responses is local. A queued hook has no completion time. A trusted Cloudflare result with deployment ID and actual completion time is still required. No completion integration was deployed. Keep the dashboard untracked until there is verified delivery evidence.
- For rollback, stop new writers, leave ads off, retain all schema and event history, and use a reviewed forward correction. No existing data needs restoring. Preserve the pending workspace and obtain owner review before Batch 4.
