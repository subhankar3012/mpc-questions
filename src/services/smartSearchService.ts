import type { QuestionPaper } from "@/types";
import { getAvailableFacets, searchQuestionPosts } from "./questionPaperService";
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
  course?: string;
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
 * Typeahead suggestions backed by `rpc_get_available_facets()` + `rpc_search_question_posts()`.
 */
export async function getSmartSuggestions(
  query: string,
  limit = 8
): Promise<{ suggestions: SmartSuggestion[]; didYouMean?: string }> {
  const clean = query.trim().replace(/^#/, "");
  if (clean.length < 2) return { suggestions: [] };

  const suggestRate = checkClientRateLimit("search_suggest", 40, 60);
  if (suggestRate.allowed) {
    recordActionAttempt("search_suggest");
    try {
      const lc = clean.toLowerCase();
      const [facets, hits] = await Promise.all([
        getAvailableFacets(),
        searchQuestionPosts({ searchQuery: clean, page: 1, pageSize: limit }),
      ]);

      const suggestions: SmartSuggestion[] = [];
      const seen = new Set<string>();

      for (const course of facets.courses) {
        if (course.label.toLowerCase().includes(lc) || course.slug.toLowerCase().includes(lc)) {
          const k = `c:${course.slug}`;
          if (!seen.has(k)) {
            seen.add(k);
            suggestions.push({
              type: "course",
              text: course.label,
              courseInfo: `${course.count} paper(s)`,
              similarityScore: 0.9,
              isTypoCorrection: false,
            });
          }
        }
      }

      for (const p of hits.papers) {
        const k = `p:${p.paperName.toLowerCase()}`;
        if (!seen.has(k)) {
          seen.add(k);
          suggestions.push({
            type: "paper",
            text: p.paperName,
            shortTag: p.paperCode || undefined,
            courseInfo: `${p.course} · Sem ${p.semester} · ${p.year} ${p.examType}`,
            similarityScore: 0.95,
            isTypoCorrection: false,
          });
        }
        if (suggestions.length >= limit) break;
      }

      return { suggestions: suggestions.slice(0, limit) };
    } catch (err) {
      console.warn("[SmartSearch] Suggestion query failed:", err);
    }
  }

  return { suggestions: [] };
}

/**
 * Server-side smart search powered by `rpc_search_question_posts()`.
 */
export async function executeSmartSearch(params: SmartSearchParams): Promise<SmartSearchResult> {
  const q = (params.query || "").trim();
  const pageSize = params.pageSize || 30;
  const page = params.page || 1;

  const searchRate = checkClientRateLimit("search_execute", 30, 60);
  if (searchRate.allowed) {
    recordActionAttempt("search_execute");
  }

  const res = await searchQuestionPosts({
    searchQuery: q || undefined,
    department: params.subjectType || undefined,
    course: params.course || undefined,
    semester: params.semester,
    year: params.year,
    examType: params.examType || undefined,
    page,
    pageSize,
  });

  const { suggestions } = q.length >= 2 ? await getSmartSuggestions(q, 5) : { suggestions: [] };

  return {
    papers: res.papers,
    total: res.totalCount,
    suggestedCorrections: suggestions,
    query: q,
  };
}
