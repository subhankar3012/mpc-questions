# Architecture and database schema

Latest owner direction, 2 January 2027. Antigravity handles live testing and deployment. Reuse the existing Portfolio Notifications Apps Script with owner-only delivery, a separate MPC signing secret and a scoped handler. The local bundle supersedes the separate project plan. No live send or release. [Antigravity mail handoff](ANTIGRAVITY_MAIL_HANDOFF.md).

## Single-institution v2 PostgreSQL schema

Defined in `supabase/migrations/20261215000000_mpc_v2_clean_schema.sql`, `20261215010000_mpc_v2_data_cleaning_and_67_departments.sql`, and subsequent RLS/search migrations. All multi-college overhead tables (`colleges`, `college_degree_types`, etc.) and `competitive_*` tables/functions were removed.

### Core tables

| Table | Purpose | Key columns & constraints |
| :--- | :--- | :--- |
| `public.departments` | Unified MPC Autonomous College programmes (67+ official 2026–27 UG, PG & Diploma programmes) | `id`, `name`, `short_name`, `slug` (`UNIQUE`), `program_level` (`'UG'` or `'PG'`), `is_active`, `display_order` |
| `public.semesters` | Adaptive semester rows linked to each department | `id`, `department_id` (FK -> `departments`), `semester_number` (`1..8` UG, `1..4` PG, `1..2` PGDCA) |
| `public.exam_types` | Canonical 3-value exam taxonomy | `'Semester'`, `'Mid Semester'`, `'Practical'` |
| `public.question_papers` | Canonical paper posts (`/questions/:slug`) | `id`, `department_id`, `semester`, `semester_id`, `subject_name`, `subject_normalized`, `paper_code`, `exam_type`, `exam_year`, `title`, `slug` (`UNIQUE NOT NULL`), `search_tsv`, `ocr_text`, `extracted_questions_html`, `status` (`'pending'`/`'approved'`/`'rejected'`) |
| `public.paper_images` | Ordered WebP scan pages per paper (`1..12`) | `id`, `question_paper_id` (FK `ON DELETE CASCADE`), `storage_key`, `page_number`, `mime_type`, `file_size`, `width`, `height` |
| `public.paper_questions` | Structured extracted questions (optional per paper) | `id`, `paper_id` (FK `ON DELETE CASCADE`), `question_number`, `sub_question`, `question_text`, `marks`, `page_number` |
| `public.syllabi` | Official CBCS & NEP curriculum PDFs | `id`, `department_id`, `semester`, `regulation_year`, `academic_session`, `title`, `slug` (`UNIQUE`), `file_url`, `storage_key`, `status` |
| `public.site_settings` | Global repository configuration & toggles | `maintenance_mode`, `maintenance_message`, `auto_approve_uploads`, `r2_public_url`, `max_upload_size_mb` |

### Deduplication & automatic normalization

- **Unique paper fingerprint (`uq_question_papers_fingerprint`):** Enforced on `(department_id, semester, subject_normalized, exam_type, exam_year)` so duplicate posts are rejected at the database level.
- **Trigger `prepare_question_paper_row()`:** Auto-generates canonical `title` (`{Dept} Sem {Semester} {SubjectName} ({PaperCode}) {ExamType} Question Paper {ExamYear} – MPC Autonomous College`), `slug`, `subject_normalized`, and weighted `search_tsv` on insert/update.

### Row Level Security (RLS)

- `public.question_papers`:
  - Public `SELECT` strictly `status = 'approved'` only (no pending leak).
  - Public `INSERT` allows `status = 'pending'`, or `status = 'approved'` when `public.is_auto_approve_enabled()` is `true` (`site_settings.auto_approve_uploads`).
  - `UPDATE` / `DELETE` restricted to `public.is_admin((SELECT auth.uid()))`.
- `public.paper_images`:
  - Public `SELECT` only when the parent paper has `status = 'approved'`.
  - Split `Anon insert pending paper_images` and `Authenticated insert paper_images` policies using `public.can_attach_paper_image(question_paper_id)` (`SECURITY DEFINER`), preventing `anon` from calling `is_admin(uuid)` while allowing image attachment to `pending` papers or freshly created auto-approved papers (within 15 minutes).
- `public.syllabi`:
  - Public `SELECT` strictly `status = 'approved'`; `uploaded_by_email` excluded from public reads (`public_syllabi` view / column projection); `UPDATE` / `DELETE` restricted to admins.

### Non-destructive unbundling & data cleaning

- `scripts/clean-and-unbundle-papers.mjs` and `supabase/migrations/20261215010000_mpc_v2_data_cleaning_and_67_departments.sql` normalized legacy `exam_type` values into `'Semester' | 'Mid Semester' | 'Practical'`, repaired multi-paper bundles and out-of-order page sequences, populated missing `semester_id` / `slug` / `search_tsv` values, and preserved 100% of existing papers and images.

## Analysis migration

20261228090000_paper_analysis.sql adds the default-off site setting, paper_analysis, a security-invoker admin source view and validation trigger. The paper ID is the primary key. A nullable syllabus link must match the department and semester. A returned draft has rejection_reason. Review sets identity and time from the authenticated account. Publishing needs a separate unchanged reviewed revision and rejects overlapping word sets at Jaccard >= 0.80. Source hashes are checked on save. Re-review before changing source metadata. No existing transcription is backfilled by the migration.

## Local safety changes, 2 January 2027

The applied 20270102000100_scan_revisions.sql migration adds an RLS-protected scan_revisions history and a service-role-only commit_scan_revision transaction. The Worker validates objects first. The transaction checks the actor and expected ordered keys, locks the parent and page rows and records both versions before changing page references. Row IDs stay stable. The local Worker deletes only the parent paper in one database request. Cascades remove dependent image, question and report rows together. A restrictive history foreign key blocks the entire delete. R2 objects remain intact. The local PostgreSQL rehearsal and compensating revision are documented in [HANDOFF.md](../HANDOFF.md). Do not replay the legacy OCR queue migration.

## Database update, 2 January 2027

The hosted migration IDs differ from local filenames. The editor queue, review guard, ad flag and append-only publishing log are installed. See [database verification](DB_VERIFICATION_20270102.md).

## Phase 3 local changes

Migration 20270102000300_admin_updates.sql adds a delivery queue, Realtime publication membership where available, restrictive admin policies and archive indexes. Rehearsed locally only. See [verification and rollout](PHASE_3_ACCESS.md).
