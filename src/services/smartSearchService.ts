import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { formatQuestionPaperTitle } from "@/lib/format";
import type { ExamType, QuestionPaper } from "@/types";
import { R2_PUBLIC_BASE, byNewest } from "./questionPaperService";
import { store } from "./store";
import { checkClientRateLimit, recordActionAttempt } from "@/lib/rateLimit";

export interface SmartSuggestion {
  type: "paper" | "course";
  text: string;
  shortTag?: string;
  courseInfo: string;
  similarityScore: number;
  isTypoCorrection: boolean;
}

export interface SmartSearchParams {
  query?: string;
  collegeId?: string;
  course?: string; // slug, short_name or uuid
  semester?: number;
  year?: number;
  examType?: string;
  courseType?: string;
  subjectType?: string;
  page?: number;
  pageSize?: number;
}

export interface SmartSearchResult {
  papers: QuestionPaper[];
  total: number;
  didYouMean?: string;
  suggestedCorrections?: SmartSuggestion[];
  query: string;
}

/**
 * Fetch real-time typeahead suggestions & typo corrections via PostgreSQL trigram/fuzzy matching
 */
export async function getSmartSuggestions(query: string, limit = 8): Promise<{
  suggestions: SmartSuggestion[];
  didYouMean?: string;
}> {
  const clean = query.trim().replace(/^#/, "");
  if (clean.length < 2) {
    return { suggestions: [] };
  }

  // Rate limit: max 40 suggestion queries per minute
  const suggestRate = checkClientRateLimit("search_suggest", 40, 60);
  if (suggestRate.allowed) {
    recordActionAttempt("search_suggest");
    try {
      const { data, error } = await supabase.rpc("rpc_smart_search_suggest", {
        query_text: clean,
        suggest_limit: limit,
      });

      if (!error && Array.isArray(data)) {
        const suggestions: SmartSuggestion[] = data.map((d: any) => ({
          type: d.suggestion_type === "course" ? "course" : "paper",
          text: d.text,
          shortTag: d.short_tag || undefined,
          courseInfo: d.course_info,
          similarityScore: Number(d.similarity_score) || 0,
          isTypoCorrection: Boolean(d.is_typo_correction),
        }));

        // If top suggestion is a typo correction and query doesn't exactly match it
        let didYouMean: string | undefined;
        const topTypo = suggestions.find((s) => s.isTypoCorrection && s.text.toLowerCase() !== clean.toLowerCase());
        if (topTypo && topTypo.similarityScore >= 0.45) {
          didYouMean = topTypo.text;
        }

        return { suggestions, didYouMean };
      }
    } catch (err) {
      console.warn("[SmartSearch] Error fetching suggestions from Supabase RPC:", err);
    }
  }

  // Fallback to store
  const db = store.get();
  const lowerQ = clean.toLowerCase();
  const matched = db.papers
    .filter((p) => p.paperName.toLowerCase().includes(lowerQ) || p.shortTag?.toLowerCase().includes(lowerQ))
    .slice(0, limit)
    .map((p) => ({
      type: "paper" as const,
      text: p.paperName,
      shortTag: p.shortTag,
      courseInfo: `${p.course} · Sem ${p.semester} · ${p.year} ${p.examType}`,
      similarityScore: 0.8,
      isTypoCorrection: false,
    }));

  return { suggestions: matched };
}

/**
 * Server-side smart search with priority ranking:
 * Exact match -> Alias match -> Prefix/partial -> Fuzzy/typo match
 */
export async function executeSmartSearch(params: SmartSearchParams): Promise<SmartSearchResult> {
  const q = (params.query || "").trim();
  const pageSize = params.pageSize || 30;
  const page = params.page || 1;
  const offset = (page - 1) * pageSize;

  // Rate limit: max 30 search queries per minute to protect DB
  const searchRate = checkClientRateLimit("search_execute", 30, 60);
  if (!searchRate.allowed) {
    console.warn(`[SmartSearch] Client rate limit exceeded (30 req/min). Serving from local store.`);
  } else {
    recordActionAttempt("search_execute");
    try {
      let resolvedCollegeId: string | null = null;
      if (params.collegeId) {
        if (isUuid(params.collegeId)) {
          resolvedCollegeId = params.collegeId;
        } else {
          const cleanId = sanitizeSlugOrCode(params.collegeId);
          if (cleanId) {
            const { data: cRow } = await supabase
              .from("colleges")
              .select("id")
              .or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`)
              .maybeSingle();
            if (cRow?.id) resolvedCollegeId = cRow.id;
          }
        }
      }

      const { data: rows, error } = await supabase.rpc("rpc_smart_search_questions", {
        search_query: q || null,
        filter_course: params.course || null,
        filter_semester: params.semester || null,
        filter_year: params.year || null,
        filter_exam_type: params.examType || null,
        filter_subject_type: params.subjectType || null,
        filter_course_type: params.courseType || null,
        filter_college: resolvedCollegeId,
        page_limit: pageSize,
        page_offset: offset,
      });

    if (!error && Array.isArray(rows)) {
      // 1. Fetch images for returned question papers
      const paperIds = rows.map((r: any) => r.id);
      let imagesMap = new Map<string, string[]>();

      if (paperIds.length > 0) {
        const { data: images } = await supabase
          .from("paper_images")
          .select("question_paper_id, storage_key, page_number")
          .in("question_paper_id", paperIds)
          .order("page_number");

        if (images) {
          images.forEach((img: any) => {
            const url = `${R2_PUBLIC_BASE}/${img.storage_key}`;
            if (!imagesMap.has(img.question_paper_id)) {
              imagesMap.set(img.question_paper_id, []);
            }
            imagesMap.get(img.question_paper_id)!.push(url);
          });
        }
      }

      // 2. Map DB rows to QuestionPaper objects
      const papers: QuestionPaper[] = rows.map((row: any) => {
        const imgs = imagesMap.get(row.id) || [];
        const pages = imgs.length > 0 ? imgs : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`];

        return {
          id: row.id,
          courseId: row.course_slug || "general",
          course: row.course || "Course",
          courseName: row.course_name,
          paperId: row.paper_id,
          paperName: row.paper_name || "Paper",
          paperCode: row.paper_code || undefined,
          shortTag: row.short_tag || undefined,
          title: row.title || formatQuestionPaperTitle(row.course || "Course", row.semester || 1, row.paper_name || "Paper"),
          semester: row.semester || 1,
          semesterId: row.semester_id,
          year: row.year,
          examType: (row.exam_type as ExamType) || "Regular",
          note: row.note,
          status: row.status,
          uploadedByName: row.uploaded_by_name || "Student Contributor",
          pages,
          pageCount: pages.length,
          uploadedAt: row.created_at,
          subject: row.paper_name,
          subjectShort: row.short_tag || row.paper_name,
          subjectId: row.paper_id,
          collegeId: row.college_id,
          college: row.college_name || "MPC",
        };
      });

      // 3. Typo suggestions / "Did you mean" check
      let didYouMean: string | undefined;
      let suggestedCorrections: SmartSuggestion[] = [];

      if (q.length >= 2) {
        const { suggestions, didYouMean: dym } = await getSmartSuggestions(q, 5);
        suggestedCorrections = suggestions;
        if (dym && (papers.length === 0 || suggestions[0]?.isTypoCorrection)) {
          didYouMean = dym;
        }
      }

      return {
        papers,
        total: papers.length,
        didYouMean,
        suggestedCorrections,
        query: q,
      };
    }
  } catch (err) {
    console.warn("[SmartSearch] RPC execution failed, falling back to local search:", err);
  }
}

  // Fallback to local store filtering
  const db = store.get();
  let filtered = [...db.papers];

  if (params.collegeId) {
    filtered = filtered.filter((p) => p.collegeId === params.collegeId);
  }
  if (params.course) {
    filtered = filtered.filter(
      (p) => p.courseId.toLowerCase() === params.course?.toLowerCase() || p.course.toLowerCase() === params.course?.toLowerCase()
    );
  }
  if (params.semester) {
    filtered = filtered.filter((p) => p.semester === params.semester);
  }
  if (params.year) {
    filtered = filtered.filter((p) => p.year === params.year);
  }
  if (params.examType) {
    filtered = filtered.filter((p) => p.examType.toLowerCase() === params.examType?.toLowerCase());
  }
  if (q) {
    const lq = q.toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.paperName.toLowerCase().includes(lq) ||
        p.shortTag?.toLowerCase().includes(lq) ||
        p.title.toLowerCase().includes(lq)
    );
  }

  filtered.sort(byNewest);

  return {
    papers: filtered.slice(offset, offset + pageSize),
    total: filtered.length,
    query: q,
  };
}
