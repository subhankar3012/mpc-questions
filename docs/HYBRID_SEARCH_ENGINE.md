# Hybrid two-layer search engine

Implemented across `supabase/migrations/20261215010000_hybrid_fuzzy_search.sql`, `supabase/migrations/20261215020000_strict_ranked_search.sql`, `src/services/questionPaperService.ts`, `src/components/UnifiedFilterBar.tsx`, and `src/pages/QuestionBank.tsx`.

## Layer 1 — Decoupled client input, caching & suggestions

- **Decoupled `draftQuery` state (`UnifiedFilterBar.tsx`):**
  - Typing updates local `draftQuery` only; `setSearchParams` (`?q=`) is never called per keystroke.
  - `commitSearch(value)` runs ONLY when:
    1. Typing pauses for **`500ms`** (previous timer cleared on each keystroke),
    2. User presses **`Enter`** (`<form onSubmit>`), or
    3. User clicks the right-side **Manual Search button** (`aria-label="Search papers"`, `type="submit"`, separated by a `1px` left hairline border).
  - External URL updates (Back/Forward/Reset) sync `draftQuery` only when the input is not actively focused or when cleared.
- **Request deduplication & 2-minute LRU cache (`questionPaperService.ts`):**
  - Both `searchQuestionPosts()` and `getSearchSuggestions()` use an in-memory LRU cache (`60` entries, `120_000ms` TTL) and `AbortController` (`abortSignal`) so repeat queries and backspacing resolve in `0ms` with zero network calls.
- **Keep-previous-data rendering (`QuestionBank.tsx`):**
  - Background filter/search updates keep existing cards visible with a subtle top hairline progress bar until new results arrive (no skeleton flash).
- **Focused Smart Recommendations Popover (`UnifiedFilterBar.tsx`):**
  - Shows max `5` high-signal items after `400ms` typing pause: local shortcut expansion chip (`expandAcademicShortcut`), matching department filters, and direct `/questions/:slug` paper links.

## Layer 2 — PostgreSQL 5-tier strict ranking

1. **Intent & Stopword Parsing (`clean_search_tokens`, `parse_search_intent`):**
   - Strips generic stopwords (`question`, `paper`, `exam`, `mpc`, `autonomous`, `college`, etc.) unless they are the only tokens.
   - Extracts embedded filters (`sem 2`, `2026`, `mid`, `practical`) automatically from natural queries (e.g., `"bca sem 2 2026 mid"`).
   - Expands verified academic acronyms (`dbms`, `os`, `cn`, `dsa`, `oop`, `ai`, `se`, `coa`, `dwdm`, `evs`, `comp`, `chem`, `phy`, `bot`, `zool`, `geol`).
2. **Strict 5-Tier Scoring (`rpc_search_question_posts`):**
   - **Tier 1 (`100`):** Exact or normalized `paper_code` match (`normalize_code_key`, e.g., `"ca103"` -> `US-II-BCA-CC-103`).
   - **Tier 2 (`85–88`):** Exact or prefix `subject_name` / `departments` match.
   - **Tier 3 (`65–80`):** All-tokens (`AND`) weighted full-text search across `search_tsv`.
   - **Tier 4 (`45–60`):** High-confidence `pg_trgm` fuzzy match (`word_similarity >= 0.42` on `subject_name` and `paper_code` only).
   - **Tier 5 (`25`):** OCR question topic match returning `matched_snippet` (`ts_headline`, rendered on `QuestionPostCard` as `Matched in question: “...”`).
   - **Cutoff:** Rows scoring `< 20` are excluded; zero junk padding on unmatched queries.

## Admin archive query

ManagePapers uses src/services/adminArchive.ts for a separate approved-only PostgREST query. Exact count, 25-row ranges, descending approval date and ID tie-breaker keep pages deterministic. Filters include department UUID, year, paper ID, metadata, OCR and extracted HTML. Course names resolve through the programme list. Images are ordered by page number. Search is debounced 350 ms. Errors never fall back to demo rows or a successful zero. The public ranked RPC and its cache are unchanged.

## Phase 3 local changes

Optional Elasticsearch ranks snapshot IDs with code boosts, phrase scoring and fuzzy matching. Approved-only hydration checks current filters and restores rank. Invalid or missing results use the existing Supabase RPC. See [verification and rollout](PHASE_3_ACCESS.md).
