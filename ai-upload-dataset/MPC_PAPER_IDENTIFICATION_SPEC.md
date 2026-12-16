# MPC Autonomous College — AI Paper Identification & Renaming Spec

Use this folder (`ai-upload-dataset/`) as the ground-truth reference & dataset for implementing **AI auto-identification in the `/upload` flow**.

## Saved Files in This Folder
1. **`MPC_PAPER_IDENTIFICATION_SPEC.md`** — Complete identification, decoding, page-ordering, and renaming rules.
2. **`cleaned_papers_dataset.json`** — All **286** cleaned, unbundled, approved MPC Autonomous College question papers from production (`title`, `slug`, `department_id`, `department_name`, `program_level`, `semester`, `subject_name`, `paper_code`, `exam_type`, `exam_year`, `ocr_text_sample`).
3. **`departments.json`** — All **69** active MPC Autonomous College programmes (`UG` 8-sem, `PG` 4-sem, `PGDCA` 2-sem, plus `B.SC COMMON`).
4. **`vision_scan_examples.json`** — **443** real Vision API image-to-JSON extraction examples cached during the database cleanup scan.

---

## 1. AI Vision Extraction Prompt (Page-Level)

When a user uploads 1 or more images in `/upload`, run the Vision model (`gemini-3.5-flash-lite` / fallback) on the image(s) with this structured JSON prompt:

```text
You are an expert academic archivist for MPC Autonomous College, Baripada.
Inspect this question paper page image carefully and return ONLY a single valid JSON object (no markdown fences) with these exact keys:
{
  "has_top_exam_header": boolean, // true ONLY if the top of this page has an official college exam header / paper code / exam title / Full Marks / Time block (i.e. Page 1 of a paper)
  "is_continuation_page": boolean, // true if this is Page 2+ continuing questions (e.g. Group-B, Part-II, Q.3, Q.4, [P.T.O./Cont...]) without a new top exam header
  "detected_page_number": number|null, // printed page number if visible (e.g. 1, 2, 3, 4), else null
  "first_question_number": number|null, // first question number visible on this page (e.g. 1, 2, 3), else null
  "has_cont_marker": boolean, // true if "[Cont..." or "P.T.O." appears at the bottom
  "paper_code": string|null, // exact paper code printed at top e.g. "UM-II-Zool-C-1.3(Maj)", "US-I-PHY-C-1.1", "MCA-102", "VAC-101", "AEC-II"
  "subject_name": string|null, // clean subject / paper title (not "Mid Semester" or raw filename)
  "department_hint": string|null, // e.g. "B.Sc. Zoology", "B.Sc. Chemistry", "BA Hindi", "MCA", "BCA", "B.Sc. Common"
  "level_hint": "UG"|"PG"|null,
  "semester_hint": number|null, // 1..8 integer
  "exam_type_hint": "Semester"|"Mid Semester"|"Practical"|null, // Mid-Sem/Internal -> "Mid Semester", End-Sem/Regular/Back -> "Semester", Lab -> "Practical"
  "exam_year_hint": number|null, // 4-digit year e.g. 2024, 2025, 2026
  "ocr_excerpt": string // concise plain-text transcription of the main questions visible on this page (max 600 chars)
}
```

---

## 2. Deterministic Decoding Rules (Paper Code & Header -> Metadata)

Apply these deterministic rules **on top of** the Vision output (taken from `scripts/clean-and-unbundle-papers.mjs`):

### A. Program Level (`UG` vs `PG`) & Exam Type (`Semester` / `Mid Semester` / `Practical`)
1. **Paper Code Prefix Rules (Highest Priority):**
   - `UM-...` (e.g. `UM-II-ZOOL-C-1.3(MAJ)`) -> `program_level = "UG"`, `exam_type = "Mid Semester"`
   - `US-...` (e.g. `US-I-GEOL-C-1.1`) -> `program_level = "UG"`, `exam_type = "Semester"`
   - `PM-...` (e.g. `PM-III-ZOOL-CC-301`) -> `program_level = "PG"`, `exam_type = "Mid Semester"`
   - `PS-...` (e.g. `PS-III-MCA-CA-3.2`) -> `program_level = "PG"`, `exam_type = "Semester"`
2. **Exam Type Fallback Keywords:**
   - Contains `mid`, `internal`, `sessional` (or `F.M. - 10` / `F.M. - 20`, `Time : 1 hr`) -> `"Mid Semester"`
   - Contains `practical`, `lab` -> `"Practical"`
   - Otherwise (e.g. `Full Marks - 100`, `Time : 3 hrs`, `Reg`, `Back`) -> `"Semester"`

### B. Semester Extraction & Clamping
- Parse Roman numeral after prefix:
  - Regex: `/^(?:UM|US|PM|PS|UG|PG)[-_\s]+(VIII|VII|VI|IV|V|III|II|I)\b/i`
  - `I -> 1`, `II -> 2`, `III -> 3`, `IV -> 4`, `V -> 5`, `VI -> 6`, `VII -> 7`, `VIII -> 8`
- Clamp to programme bounds:
  - `PGDCA (pgdca-sfc)`: `1..2`
  - `PG`: `1..4`
  - `UG`: `1..8`

### C. Department Short-Code Resolution
Match combined text (`paper_code + department_hint + subject_name`) against these canonical slugs (using `level` `"UG"` vs `"PG"` to disambiguate):

| Pattern | UG Slug | PG Slug |
| :--- | :--- | :--- |
| `\bzool\|\bzoo\b` | `bsc-zoology` | `msc-zoology` |
| `\bbot\b\|\bbotany\b` | `bsc-botany` | `msc-botany` |
| `\bchem\b\|\bchemistry\b` | `bsc-chemistry` | `msc-chemistry` |
| `\bphys?\b\|\bphysics\b` | `bsc-physics` | `msc-physics` |
| `\bmath\b\|\bmathematics\b` | `bsc-mathematics` | `msc-mathematics` |
| `\bgeol\b\|\bgeology\b` | `bsc-geology` | `msc-geology` |
| `\bmca\b` / `\bbca\b` / `\bmba\b` / `\bbba\b` / `\bpgdca\b` | `bca-sfc` / `bba-sfc` | `mca-sfc` / `mba-sfc` / `pgdca-sfc` |
| `\bhin(di)?\b` | `ba-hindi` | `ma-hindi` |
| `\bedn\b\|\beducation\b` | `ba-education` | `ma-education` |
| `\beng(lish)?\b` | `ba-english` | `ma-english` |
| `\bhist(ory)?\b` | `ba-history` | `ma-history` |
| `\beco(nomics)?\b` | `ba-economics` | `ma-economics` |
| `\bpol(\.?\s*sc)?\b\|\bpolitical\b` | `ba-political-science` | `ma-political-science` |
| `\bphil(osophy)?\b` | `ba-philosophy` | `ma-philosophy` |
| `\bodia\b` | `ba-odia` | `ma-odia` |
| `\bskt\b\|\bsanskrit\b` | `ba-sanskrit` | `ma-sanskrit` |
| `\bsoc(iology)?\b` | `ba-sociology` | `ma-sociology` |
| `\bpsy(chology)?\b` | `ba-psychology` | `ma-psychology` |
| `\bstat(istics)?\b` | `ba-statistics` | `ma-statistics` |
| `\banth(ropology)?\b` | `ba-anthropology` | `ma-anthropology` |
| `\bgeo(graphy)?\b` | `ba-geography` | `ma-geography` |
| `\bcom(merce)?\b` | `bcom-commerce` | `mcom-commerce` |

- **Common Papers (`VAC`, `AEC`, `SEC`, `MDC`, `ES&DM`, `Indian Constitution`):** If shared across Science/Arts/Commerce without a specific home department, map to `ug-science-common` (`B.SC COMMON`) when appropriate.

### D. Exam Year
- Extract 4-digit year from `exam_year_hint` or header (`2024`, `2025`, `2026`, etc.), clamped to `2020..currentYear`.

### E. Multi-Page Ordering vs Mixed-Paper Unbundling
When multiple images are uploaded at once:
1. If **multiple images have `has_top_exam_header === true`** and **distinct `paper_code`s** -> warn the user or auto-split them into separate papers!
2. If **only 1 image has `has_top_exam_header === true`** and the others have `is_continuation_page === true` -> keep them together and sort so:
   - `has_top_exam_header === true` is **Page 1**
   - Remaining pages are sorted by `detected_page_number`, then `first_question_number`, then `[Cont...` marker order.

---

## 3. Canonical Title, Slug & Duplicate Fingerprint

- **Canonical Title Format:**
  `{DeptShort} Sem {Semester} {SubjectName} ({PaperCode}) {ExamType} Question Paper {ExamYear} – MPC Autonomous College`
  *(Example: `B.Sc. Zool Sem 2 Zoology Major Core 1.3 (UM-II-ZOOL-C-1.3(MAJ)) Mid Semester Question Paper 2026 – MPC Autonomous College`)*
- **Canonical Slug Format:**
  Lowercase hyphenated `{deptShort}-sem-{semester}-{subjectName}-{paperCode}-{examType}-{examYear}` (generated automatically by DB trigger `prepare_question_paper_row()`).
- **Duplicate Prevention Fingerprint:**
  Unique constraint `uq_question_papers_fingerprint` on `(department_id, semester, subject_normalized, exam_type, exam_year)` where `subject_normalized = lower(regexp_replace(subject_name, '[^a-z0-9]+', '', 'g'))`.
