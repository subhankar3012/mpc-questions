# Architecture and database schema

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
