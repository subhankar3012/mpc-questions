import { supabase } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { formatQuestionPaperTitle } from "@/lib/format";
import { R2_PUBLIC_BASE, WORKER_URL } from "@/services/storageService";
import type { ExamType, PaperFilters, QuestionPaper } from "@/types";
import { createPaperTag } from "./paperTagService";
import { store } from "./store";

export { R2_PUBLIC_BASE };

export class ApiError extends Error {
  constructor(
    public kind: "network" | "not_found" | "invalid" | "server",
    message = "Something went wrong."
  ) {
    super(message);
  }
}

export const byNewest = (a: QuestionPaper, b: QuestionPaper) =>
  b.year - a.year || b.uploadedAt.localeCompare(a.uploadedAt);

export interface RawFacetRow {
  facet_type: "department" | "course" | "semester" | "subject" | "year" | "exam_type";
  facet_key: string;
  label: string;
  slug: string;
  program_level: "UG" | "PG" | null;
  department_id: string | null;
  semester: number | null;
  exam_year: number | null;
  approved_papers_count: number;
}

export interface AvailableFacetsBundle {
  departments: Array<{ id: string; name: string; slug: string; programLevel: "UG" | "PG"; count: number }>;
  courses: Array<{ id: string; label: string; slug: string; departmentId: string | null; programLevel: "UG" | "PG"; count: number }>;
  semesters: Array<{ courseId: string; semester: number; label: string; departmentId: string | null; count: number }>;
  subjects: Array<{
    courseId: string;
    semester: number;
    key: string;
    label: string;
    slug: string;
    departmentId: string | null;
    count: number;
  }>;
  years: Array<{ year: number; count: number }>;
  examTypes: Array<{ name: string; slug: string; count: number }>;
}

export interface QuestionPostSearchParams {
  searchQuery?: string;
  department?: string; // department UUID or slug
  course?: string; // course UUID, slug, or short name
  semester?: number;
  subject?: string;
  year?: number;
  examType?: string;
  page?: number;
  pageSize?: number;
  signal?: AbortSignal;
}

export interface SearchSuggestion {
  kind: "paper" | "department";
  label: string;
  sublabel: string;
  slug: string;
  departmentSlug: string;
  paperCode?: string;
  semester?: number;
  examYear?: number;
  examType?: string;
}

const ACADEMIC_SHORTCUTS: Record<string, string> = {
  dbms: "database management systems",
  os: "operating systems",
  cn: "computer networks",
  dsa: "data structures algorithms",
  oop: "object oriented programming",
  ai: "artificial intelligence",
  se: "software engineering",
  coa: "computer organization architecture",
  dwdm: "data warehousing data mining",
  evs: "environmental studies",
  comp: "computer",
  chem: "chemistry",
  phy: "physics",
  bot: "botany",
  zool: "zoology",
  geol: "geology",
};

export function expandAcademicShortcut(rawQuery: string): {
  expanded: string;
  didExpand: boolean;
} {
  const clean = rawQuery.trim().replace(/^#/, "").replace(/\s+/g, " ");
  if (!clean) return { expanded: "", didExpand: false };
  const tokens = clean.split(" ");
  let changed = false;
  const out = tokens.map((tok) => {
    const match = ACADEMIC_SHORTCUTS[tok.toLowerCase()];
    if (match) {
      changed = true;
      return match;
    }
    return tok;
  });
  return { expanded: out.join(" "), didExpand: changed };
}

export interface QuestionPostSearchResult {
  papers: QuestionPaper[];
  totalCount: number;
  page: number;
  pageSize: number;
}

let cachedFacets: { data: AvailableFacetsBundle; fetchedAt: number } | null = null;
const FACETS_TTL_MS = 60_000;

export function invalidateAvailableFacetsCache(): void {
  cachedFacets = null;
}

/**
 * Fetches dynamic, populated filter facets via `rpc_get_available_facets()`.
 * Eliminates dead/empty departments, courses, semesters, subjects, and years.
 */
export async function getAvailableFacets(forceRefresh = false): Promise<AvailableFacetsBundle> {
  if (!forceRefresh && cachedFacets && Date.now() - cachedFacets.fetchedAt < FACETS_TTL_MS) {
    return cachedFacets.data;
  }

  const empty: AvailableFacetsBundle = {
    departments: [],
    courses: [],
    semesters: [],
    subjects: [],
    years: [],
    examTypes: [],
  };

  try {
    const { data, error } = await supabase.rpc("rpc_get_available_facets");
    if (error || !Array.isArray(data)) {
      console.warn("[QuestionPaperService] rpc_get_available_facets warning:", error?.message);
      return empty;
    }

    const bundle: AvailableFacetsBundle = {
      departments: [],
      courses: [],
      semesters: [],
      subjects: [],
      years: [],
      examTypes: [],
    };

    for (const row of data as RawFacetRow[]) {
      const count = Number(row.approved_papers_count) || 0;

      if (row.facet_type === "department") {
        const deptId = row.department_id || row.facet_key;
        const level: "UG" | "PG" = row.program_level === "PG" ? "PG" : "UG";
        bundle.departments.push({
          id: deptId,
          name: row.label,
          slug: row.slug,
          programLevel: level,
          count,
        });
        bundle.courses.push({
          id: deptId,
          label: row.label,
          slug: row.slug,
          departmentId: deptId,
          programLevel: level,
          count,
        });
      } else if (row.facet_type === "semester" && row.department_id && row.semester != null) {
        bundle.semesters.push({
          courseId: row.department_id,
          semester: Number(row.semester),
          label: row.label,
          departmentId: row.department_id,
          count,
        });
      } else if (row.facet_type === "year" && row.exam_year != null) {
        bundle.years.push({ year: Number(row.exam_year), count });
      } else if (row.facet_type === "exam_type") {
        bundle.examTypes.push({ name: row.label, slug: row.slug, count });
      }
    }

    bundle.years.sort((a, b) => b.year - a.year);
    bundle.semesters.sort((a, b) => a.semester - b.semester);
    cachedFacets = { data: bundle, fetchedAt: Date.now() };
    return bundle;
  } catch (err) {
    console.warn("[QuestionPaperService] Error loading available facets:", err);
    return empty;
  }
}

async function resolveDepartmentUuid(val?: string): Promise<string | null> {
  const clean = (val || "").trim();
  if (!clean) return null;
  if (isUuid(clean as unknown)) return clean;

  const facets = await getAvailableFacets();
  const lc = clean.toLowerCase();
  const facetHit = facets.departments.find(
    (d) => d.slug.toLowerCase() === lc || d.name.toLowerCase() === lc
  );
  if (facetHit) return facetHit.id;

  const { data } = await supabase
    .from("departments")
    .select("id")
    .or(`slug.ilike.${clean},short_name.ilike.${clean},name.ilike.${clean}`)
    .maybeSingle();
  return data?.id || null;
}

async function resolveCourseUuid(val?: string): Promise<string | null> {
  return resolveDepartmentUuid(val);
}

async function fetchImagesMap(paperIds: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (paperIds.length === 0) return map;

  const { data: images } = await supabase
    .from("paper_images")
    .select("question_paper_id, storage_key, page_number")
    .in("question_paper_id", paperIds)
    .order("page_number", { ascending: true });

  if (Array.isArray(images)) {
    for (const img of images) {
      const url = `${R2_PUBLIC_BASE}/${img.storage_key}`;
      const list = map.get(img.question_paper_id) || [];
      list.push(url);
      map.set(img.question_paper_id, list);
    }
  }
  return map;
}

/**
 * Server-side paginated question post search backed by `rpc_search_question_posts()`.
 * Zero full-table scans or client-side filter arrays.
 */
const LRU_TTL_MS = 120_000;
const LRU_MAX_ENTRIES = 60;
const SEARCH_LRU_CACHE = new Map<string, { data: QuestionPostSearchResult; ts: number }>();
const SUGGEST_LRU_CACHE = new Map<string, { data: SearchSuggestion[]; ts: number }>();

function lruGet<T>(cache: Map<string, { data: T; ts: number }>, key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > LRU_TTL_MS) {
    cache.delete(key);
    return null;
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.data;
}

function lruSet<T>(cache: Map<string, { data: T; ts: number }>, key: string, data: T): void {
  if (cache.size >= LRU_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { data, ts: Date.now() });
}

export async function searchQuestionPosts(
  params: QuestionPostSearchParams = {}
): Promise<QuestionPostSearchResult> {
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(Math.max(1, params.pageSize || 20), 100);

  const cacheKey = JSON.stringify({
    q: params.searchQuery?.trim() || params.subject?.trim() || "",
    d: params.department || "",
    c: params.course || "",
    s: params.semester ?? null,
    y: params.year ?? null,
    e: params.examType?.trim() || "",
    p: page,
    ps: pageSize,
  });

  const cached = lruGet(SEARCH_LRU_CACHE, cacheKey);
  if (cached) return cached;

  try {
    const [deptUuid, courseUuid] = await Promise.all([
      resolveDepartmentUuid(params.department),
      resolveCourseUuid(params.course),
    ]);

    // When caller passed a course/dept identifier that doesn't match any record, return empty cleanly
    if (params.department && !deptUuid) {
      return { papers: [], totalCount: 0, page, pageSize };
    }
    if (params.course && !courseUuid) {
      return { papers: [], totalCount: 0, page, pageSize };
    }

    const effectiveDeptUuid = deptUuid || courseUuid;

    let rpcCall = supabase.rpc("rpc_search_question_posts", {
      search_query: params.searchQuery?.trim() || params.subject?.trim() || null,
      dept_id: effectiveDeptUuid,
      semester: params.semester ?? null,
      exam_year: params.year ?? null,
      exam_type: params.examType?.trim() || null,
      page,
      page_size: pageSize,
    });
    if (params.signal) {
      rpcCall = rpcCall.abortSignal(params.signal);
    }

    // Search only public metadata through the optional ranking service.
    // Never display a stale index document or trust its approval state.
    const ranked=async()=>{
      const q=params.searchQuery?.trim();
      if((import.meta as any).env?.VITE_ELASTIC_SEARCH!=="true"||!q||q.length<2)return null;
      try{
        const res=await fetch(WORKER_URL+"/api/search/papers",{method:"POST",
          signal:params.signal?AbortSignal.any([params.signal,AbortSignal.timeout(2400)]):AbortSignal.timeout(2400),
          headers:{"Content-Type":"application/json"},body:JSON.stringify({q,page,size:pageSize,
            department_id:effectiveDeptUuid,semester:params.semester,exam_year:params.year,exam_type:params.examType?.trim()})});
        if(!res.ok)return null;
        const {ids,total}=await res.json();
        if(!Array.isArray(ids)||!ids.length||ids.length>pageSize||!Number.isSafeInteger(total)||
          new Set(ids).size!==ids.length||ids.some(id=>typeof id!=="string"||!/^[0-9a-f-]{36}$/i.test(id)))return null;
        const query=supabase.from("question_papers")
          .select("id,slug,title,department_id,semester,exam_year,exam_type,subject_name,paper_code,uploaded_by_name,ocr_status,approved_at,created_at,departments(name,short_name,slug)")
          .eq("status","approved").in("id",ids);
        if(effectiveDeptUuid)query.eq("department_id",effectiveDeptUuid);
        if(params.semester)query.eq("semester",params.semester);
        if(params.year)query.eq("exam_year",params.year);
        if(params.examType?.trim())query.eq("exam_type",params.examType.trim());
        if(params.signal)query.abortSignal(params.signal);
        const {data,error}=await query;
        if(error||data?.length!==ids.length)return null;
        const byId=new Map(data.map(row=>[row.id,row]));
        return {error:null,data:ids.map(id=>{
          const row:any=byId.get(id);
          return {...row,department_name:row.departments?.name,department_short_name:row.departments?.short_name,
            department_slug:row.departments?.slug,total_count:total};
        })};
      }catch{return null}
    };
    const {data:rows,error}=await ranked()??await rpcCall;

    if (error) {
      console.warn("[QuestionPaperService] rpc_search_question_posts error:", error.message);
      return { papers: [], totalCount: 0, page, pageSize };
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return { papers: [], totalCount: 0, page, pageSize };
    }

    const paperIds = rows.map((r: any) => r.id).filter(Boolean);
    const imagesMap = await fetchImagesMap(paperIds);
    const totalCount = Number(rows[0]?.total_count) || rows.length;

    const papers: QuestionPaper[] = rows.map((row: any) => {
      const imgs = imagesMap.get(row.id) || [];
      const deptShort = row.department_short_name || row.department_name || "MPC";
      const subjectName = row.subject_name || "Paper";

      return {
        id: row.id,
        slug: row.slug,
        courseId: row.department_slug || row.department_id || "general",
        course: deptShort,
        courseName: row.department_name,
        departmentId: row.department_id,
        departmentName: row.department_name,
        paperId: row.id,
        paperName: subjectName,
        paperCode: row.paper_code || undefined,
        title: row.title || formatQuestionPaperTitle(deptShort, row.semester || 1, subjectName),
        semester: Number(row.semester) || 1,
        year: Number(row.exam_year),
        examType: (row.exam_type as ExamType) || "Semester",
        status: "approved",
        uploadedByName: row.uploaded_by_name || "Student Contributor",
        ocrStatus: row.ocr_status || "pending",
        pages: imgs.length > 0 ? imgs : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
        pageCount: imgs.length,
        uploadedAt: row.approved_at || row.created_at,
        subject: subjectName,
        subjectShort: row.paper_code || subjectName,
        subjectId: row.id,
        matchedSnippet: row.matched_snippet || undefined,
        collegeId: "mpc",
        college: "MPC",
      };
    });

    const result: QuestionPostSearchResult = { papers, totalCount, page, pageSize };
    lruSet(SEARCH_LRU_CACHE, cacheKey, result);
    return result;
  } catch (err) {
    console.warn("[QuestionPaperService] searchQuestionPosts failed:", err);
    return { papers: [], totalCount: 0, page, pageSize };
  }
}

/**
 * Fetch approved question papers via `rpc_search_question_posts()`.
 */
export async function getQuestions(f: PaperFilters = {}): Promise<QuestionPaper[]> {
  const result = await searchQuestionPosts({
    searchQuery: f.tag || f.paperName || undefined,
    department: f.subjectType || undefined,
    course: f.course || undefined,
    semester: f.semester,
    subject: f.subject || undefined,
    year: f.year,
    examType: f.examType || undefined,
    page: 1,
    pageSize: 100,
  });

  if (result.papers.length > 0) {
    return result.papers;
  }

  return store
    .get()
    .papers.filter((p) => {
      if (f.course && p.courseId !== f.course && p.course.toLowerCase() !== f.course.toLowerCase()) return false;
      if (f.semester && p.semester !== f.semester) return false;
      if (f.subject && p.subjectId !== f.subject && !p.subject.toLowerCase().includes(f.subject.toLowerCase())) return false;
      if (f.examType && p.examType.toLowerCase() !== f.examType.toLowerCase()) return false;
      if (f.year && p.year !== f.year) return false;
      return true;
    })
    .sort(byNewest);
}

/**
 * Fetch recent approved papers ordered chronologically with bounded LIMIT.
 */
export async function getRecentQuestions(limit = 6): Promise<QuestionPaper[]> {
  try {
    const { data, error } = await supabase
      .from("question_papers")
      .select(`
        id,
        slug,
        department_id,
        subject_name,
        paper_code,
        semester,
        semester_id,
        exam_year,
        exam_type,
        title,
        note,
        status,
        uploaded_by_name,
        ocr_status,
        approved_at,
        created_at,
        departments ( id, name, short_name, slug, program_level ),
        paper_images ( id, storage_key, page_number, file_size )
      `)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (!error && data && data.length > 0) {
      return data.map((row: any) => {
        const sortedImages = (row.paper_images || []).sort(
          (a: any, b: any) => a.page_number - b.page_number
        );
        const pages = sortedImages.map((img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`);
        const deptObj = Array.isArray(row.departments) ? row.departments[0] : row.departments;
        const deptSlug = deptObj?.slug || "general";
        const deptShort = deptObj?.short_name || deptObj?.name || "MPC";
        const subjectName = row.subject_name || "Paper";
        const paperCode = row.paper_code || undefined;

        return {
          id: row.id,
          slug: row.slug,
          courseId: deptSlug,
          course: deptShort,
          courseName: deptObj?.name,
          departmentId: row.department_id,
          departmentName: deptObj?.name,
          paperId: row.id,
          paperName: subjectName,
          paperCode,
          shortTag: paperCode,
          title: row.title || formatQuestionPaperTitle(deptShort, row.semester || 1, subjectName),
          semester: Number(row.semester) || 1,
          semesterId: row.semester_id,
          year: Number(row.exam_year),
          examType: row.exam_type || "Semester",
          note: row.note,
          status: row.status,
          uploadedByName: row.uploaded_by_name || "Student Contributor",
          ocrStatus: row.ocr_status || "pending",
          pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
          pageCount: pages.length,
          uploadedAt: row.approved_at || row.created_at,
          subject: subjectName,
          subjectShort: paperCode || subjectName,
          subjectId: row.id,
          collegeId: "mpc",
          college: "MPC Autonomous College",
        };
      });
    }
  } catch (err) {
    console.warn("[QuestionPaperService] Error fetching recent questions:", err);
  }

  const res = await searchQuestionPosts({ page: 1, pageSize: limit });
  return res.papers;
}

/**
 * Fetch a single approved question paper by canonical slug OR UUID.
 */
export async function getQuestion(idOrSlug: string): Promise<QuestionPaper> {
  try {
    let query = supabase
      .from("question_papers")
      .select(`
        id,
        slug,
        department_id,
        subject_name,
        paper_code,
        semester,
        semester_id,
        exam_year,
        exam_type,
        title,
        note,
        status,
        uploaded_by_name,
        extracted_questions_html, ocr_text,
        extracted_questions_json,
        ocr_status,
        approved_at,
        last_verified_at,
        created_at,
        departments ( id, name, short_name, slug, program_level ),
        paper_images ( id, storage_key, page_number, file_size )
      `);

    query = isUuid(idOrSlug) ? query.eq("id", idOrSlug) : query.eq("slug", idOrSlug);
    const { data, error } = await query.maybeSingle();

    if (!error && data) {
      const row: any = data;
      const sortedImages = (row.paper_images || []).sort(
        (a: any, b: any) => a.page_number - b.page_number
      );
      const pages = sortedImages.map((img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`);
      const deptObj = Array.isArray(row.departments) ? row.departments[0] : row.departments;
      const deptSlug = deptObj?.slug || "general";
      const deptShort = deptObj?.short_name || deptObj?.name || "MPC";
      const subjectName = row.subject_name || "Paper";
      const paperCode = row.paper_code || undefined;

      return {
        id: row.id,
        slug: row.slug,
        courseId: deptSlug,
        course: deptShort,
        courseName: deptObj?.name,
        departmentId: row.department_id,
        departmentName: deptObj?.name,
        paperId: row.id,
        paperName: subjectName,
        paperCode,
        shortTag: paperCode,
        title: row.title || formatQuestionPaperTitle(deptShort, row.semester || 1, subjectName),
        semester: Number(row.semester) || 1,
        semesterId: row.semester_id,
        year: Number(row.exam_year),
        examType: row.exam_type || "Semester",
        note: row.note,
        status: row.status,
        uploadedByName: row.uploaded_by_name || "Student Contributor",
        pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
        pageCount: pages.length,
        uploadedAt: row.approved_at || row.created_at,
        ocrText: row.ocr_text,
        extractedQuestionsHtml: row.extracted_questions_html || (row.ocr_text ? "<p>"+String(row.ocr_text).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")+"</p>" : null),
        extractedQuestionsJson: row.extracted_questions_json || null,
        ocrStatus: row.ocr_status || "pending",
        lastVerifiedAt: row.last_verified_at || null,
        subject: subjectName,
        subjectShort: paperCode || subjectName,
        subjectId: row.id,
        collegeId: "mpc",
        college: "MPC Autonomous College",
      };
    }
  } catch {
    /* fallback below */
  }

  const p = store.get().papers.find((x) => x.id === idOrSlug || x.slug === idOrSlug);
  if (!p) throw new ApiError("not_found", "Paper unavailable.");
  return p;
}

export async function getQuestionPapersByPaper(params: {
  paperId: string;
}): Promise<QuestionPaper[]> {
  const res = await searchQuestionPosts({ subject: params.paperId, pageSize: 50 });
  return res.papers;
}

export async function getQuestionPapersByCourse(params: {
  courseId: string;
}): Promise<QuestionPaper[]> {
  const res = await searchQuestionPosts({ course: params.courseId, pageSize: 100 });
  return res.papers;
}

/**
 * Distinct populated examination years from `rpc_get_available_facets()`.
 */
export async function getYears(): Promise<number[]> {
  const facets = await getAvailableFacets();
  if (facets.years.length > 0) {
    return facets.years.map((y) => y.year);
  }
  return [];
}

/**
 * Supported examination types (from populated facets or exam_types lookup table).
 */
export async function getExamTypes(): Promise<ExamType[]> {
  const facets = await getAvailableFacets();
  if (facets.examTypes.length > 0) {
    return facets.examTypes.map((e) => e.name as ExamType);
  }
  try {
    const { data, error } = await supabase
      .from("exam_types")
      .select("name, sort_order")
      .eq("is_active", true)
      .order("sort_order");
    if (!error && data && data.length > 0) {
      return data.map((d) => d.name as ExamType);
    }
  } catch {
    /* fallback */
  }
  return ["Regular", "Back", "Mid", "Practical", "Internal", "Other"];
}

/**
 * Weighted trigram + full-text search via `rpc_search_question_posts()`.
 */
export async function searchQuestions(q: string): Promise<QuestionPaper[]> {
  const trimmed = q.trim();
  if (!trimmed) return [];
  const res = await searchQuestionPosts({ searchQuery: trimmed, page: 1, pageSize: 40 });
  return res.papers;
}

/**
 * Layer 1 + Layer 2 instant autocomplete suggestions via `rpc_get_search_suggestions()`.
 */
export async function getSearchSuggestions(
  query: string,
  signal?: AbortSignal
): Promise<SearchSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const cacheKey = trimmed.toLowerCase();
  const cached = lruGet(SUGGEST_LRU_CACHE, cacheKey);
  if (cached) return cached;

  try {
    let rpcCall = supabase.rpc("rpc_get_search_suggestions", {
      search_query: trimmed,
      max_results: 5,
    });
    if (signal) {
      rpcCall = rpcCall.abortSignal(signal);
    }
    const { data, error } = await rpcCall;
    if (error || !Array.isArray(data)) return [];
    const mapped: SearchSuggestion[] = data.map((row: any) => ({
      kind: row.kind === "department" ? "department" : "paper",
      label: row.label || "",
      sublabel: row.sublabel || "",
      slug: row.slug || "",
      departmentSlug: row.department_slug || "",
      paperCode: row.paper_code || undefined,
      semester: row.semester != null ? Number(row.semester) : undefined,
      examYear: row.exam_year != null ? Number(row.exam_year) : undefined,
      examType: row.exam_type || undefined,
    }));
    lruSet(SUGGEST_LRU_CACHE, cacheKey, mapped);
    return mapped;
  } catch {
    return [];
  }
}

/**
 * One-click ZIP download of actual question paper images from Cloudflare R2.
 */
export async function downloadPaper(p: QuestionPaper): Promise<void> {
  let images: { storage_key: string; page_number: number }[] = [];

  if (isUuid(p.id)) {
    try {
      const { data, error } = await supabase
        .from("paper_images")
        .select("storage_key, page_number")
        .eq("question_paper_id", p.id)
        .order("page_number", { ascending: true });

      if (!error && data && data.length > 0) {
        images = data;
      }
    } catch (err) {
      console.warn("[Download] Failed to query paper_images:", err);
    }
  }

  if (images.length === 0 && p.pages && p.pages.length > 0) {
    images = p.pages.map((url, idx) => {
      const key = url.includes("question-papers/")
        ? url.slice(url.indexOf("question-papers/"))
        : `question-papers/${p.id}/page-${String(idx + 1).padStart(2, "0")}.webp`;
      return { storage_key: key, page_number: idx + 1 };
    });
  }

  if (images.length === 0) {
    throw new ApiError("not_found", "No question paper images found for download.");
  }

  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const cleanCourse = (p.course || "MPC").replace(/[^a-zA-Z0-9]+/g, "_");
  const cleanSubject = (p.shortTag || p.paperName || "Paper").replace(/[^a-zA-Z0-9]+/g, "_");
  const zipFilename = `${cleanCourse}_${cleanSubject}_${p.year}_${p.examType}.zip`;

  for (let i = 0; i < images.length; i++) {
    const pageNum = images[i].page_number || i + 1;
    const storageKey = images[i].storage_key;
    const padded = String(pageNum).padStart(2, "0");
    const filename = `page-${padded}.webp`;

    let blob: Blob | null = null;

    try {
      const cdnUrl = `${R2_PUBLIC_BASE}/${storageKey}?dl=${Date.now()}`;
      const resp = await fetch(cdnUrl);
      if (resp.ok) blob = await resp.blob();
    } catch {
      /* fall through to worker proxy */
    }

    if (!blob || blob.size === 0) {
      try {
        const resp = await fetch(`${WORKER_URL}/image?key=${encodeURIComponent(storageKey)}`);
        if (resp.ok) blob = await resp.blob();
      } catch {
        /* handled below */
      }
    }

    if (!blob || blob.size === 0) {
      throw new ApiError("network", `Unable to download page ${pageNum}. Please try again.`);
    }

    zip.file(filename, blob);
  }

  const zipContent = await zip.generateAsync({ type: "blob" });
  const downloadUrl = URL.createObjectURL(zipContent);
  const a = document.createElement("a");
  a.href = downloadUrl;
  a.download = zipFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);
}

/**
 * Admin metadata update using v2 `question_papers` schema columns (`exam_year`, `subject_name`).
 */
export async function updatePaper(
  id: string,
  patch: {
    title?: string;
    paperCode?: string | null;
    semester?: number;
    semesterId?: string;
    year?: number;
    examType?: string;
    note?: string;
    uploadedByName?: string;
    courseId?: string;
    paperId?: string;
    paperName?: string;
  }
): Promise<void> {
  if (isUuid(id)) {
    const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
    if (patch.title !== undefined) updateObj.title = patch.title;
    if (patch.paperCode !== undefined) updateObj.paper_code = patch.paperCode;
    if (patch.courseId !== undefined) {
      if (isUuid(patch.courseId)) {
        updateObj.department_id = patch.courseId;
      } else {
        const resolved = await resolveCourseUuid(patch.courseId);
        if (resolved) updateObj.department_id = resolved;
      }
    }

    if (patch.semester !== undefined) {
      updateObj.semester = patch.semester;
      if (patch.semesterId !== undefined) {
        updateObj.semester_id = isUuid(patch.semesterId) ? patch.semesterId : null;
      } else {
        let targetDeptId = updateObj.department_id;
        if (!targetDeptId) {
          const { data: curr } = await supabase
            .from("question_papers")
            .select("department_id")
            .eq("id", id)
            .maybeSingle();
          targetDeptId = curr?.department_id;
        }
        if (targetDeptId) {
          const { data: semRow } = await supabase
            .from("semesters")
            .select("id")
            .eq("department_id", targetDeptId)
            .eq("semester_number", patch.semester)
            .maybeSingle();
          if (semRow?.id) updateObj.semester_id = semRow.id;
        }
      }
    }

    if (patch.year !== undefined) updateObj.exam_year = patch.year;
    if (patch.examType !== undefined) updateObj.exam_type = patch.examType;
    if (patch.note !== undefined) updateObj.note = patch.note;
    if (patch.uploadedByName !== undefined) updateObj.uploaded_by_name = patch.uploadedByName;

    if (patch.paperName && patch.paperName.trim()) {
      updateObj.subject_name = patch.paperName.trim();
    }

    const { error } = await supabase.from("question_papers").update(updateObj).eq("id", id);
    if (error) {
      throw new ApiError("server", error.message || "Failed to update question paper.");
    }
    invalidateAvailableFacetsCache();
  }

  store.update((db) => {
    db.papers = db.papers.map((p) => {
      if (p.id !== id) return p;
      return {
        ...p,
        title: patch.title || p.title,
        paperName: patch.paperName || p.paperName,
        subject: patch.paperName || p.subject,
        paperCode: patch.paperCode !== undefined ? patch.paperCode : p.paperCode,
        semester: patch.semester !== undefined ? patch.semester : p.semester,
        year: patch.year ?? p.year,
        examType: patch.examType || p.examType,
        uploadedByName: patch.uploadedByName !== undefined ? patch.uploadedByName : p.uploadedByName,
        note: patch.note !== undefined ? patch.note : p.note,
      };
    });
  });
}

export async function replacePaperPages(
  paperId: string,
  pages: Array<{
    storageKey: string;
    fileSize?: number;
    width?: number;
    height?: number;
    originalFilename?: string;
  }>,
  previous: string[]
): Promise<void> {
  if (!isUuid(paperId) || pages.length === 0) {
    throw new ApiError("invalid", "Invalid paper ID or empty pages list.");
  }

  if (!previous?.length || previous.length !== pages.length) {
    throw new ApiError("invalid", "Provide exactly one replacement per existing scan.");
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError("invalid", "Sign in to replace scans.");
  const response = await fetch(`${WORKER_URL}/api/admin/scan-revisions`, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({
      paperId, pages,
      expected: previous.map(url => new URL(url).pathname.slice(1)),
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success !== true) {
    throw new ApiError("server", result?.error || "Scan revision unconfirmed. Reload before retrying.");
  }

  const newPageUrls = pages.map((p) => `${R2_PUBLIC_BASE}/${p.storageKey}`);
  store.update((db) => {
    db.papers = db.papers.map((p) =>
      p.id === paperId ? { ...p, pages: newPageUrls, pageCount: newPageUrls.length } : p
    );
  });
}

export async function deletePaper(id: string): Promise<void> {
  if (isUuid(id)) {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) {
      throw new ApiError("invalid", "Administrator session required to delete papers.");
    }

    const res = await fetch(`${WORKER_URL}/api/admin/paper/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body?.success) {
      throw new ApiError("server", body?.error || body?.message || "Failed to delete paper.");
    }
    invalidateAvailableFacetsCache();
  }

  store.update((db) => {
    db.papers = db.papers.filter((x) => x.id !== id);
  });
}

export async function saveExtractedQuestionsArticle(
  paperId: string,
  data: {
    html: string;
    json?: any[];
    ocrText?: string;
    ocrStatus?: "pending" | "auto_extracted" | "admin_verified";
  }
): Promise<{ success: boolean; message?: string }> {
  try {
    const ocrStatus = data.ocrStatus || "admin_verified";
    const lastVerifiedAt = new Date().toISOString();
    const updatePayload: Record<string, any> = {
      extracted_questions_html: data.html,
      extracted_questions_json: data.json || [],
      ocr_status: ocrStatus,
      last_verified_at: ocrStatus === "admin_verified" ? lastVerifiedAt : null,
    };
    if (data.ocrText !== undefined) {
      updatePayload.ocr_text = data.ocrText;
    }

    if(!data.html.replace(/<[^>]*>/g,"").trim()) return {success:false,message:"Missing questions"}
    const { error } = await supabase.from("question_papers").update(updatePayload)
      .eq("id", paperId).neq("ocr_status","admin_verified")
      .or('extracted_questions_html.is.null,extracted_questions_html.eq.""')
      .or('ocr_text.is.null,ocr_text.eq.""').select("id").single();

    if (error) {
      return { success: false, message: error.message };
    }

    store.update((db) => {
      db.papers = db.papers.map((p) =>
        p.id === paperId
          ? {
              ...p,
              extractedQuestionsHtml: data.html,
              extractedQuestionsJson: data.json || [],
              ocrStatus,
              lastVerifiedAt,
            }
          : p
      );
    });

    const {requestRebuild}=await import("@/lib/requestRebuild")
    if(!await requestRebuild())return {success:false,message:"Saved. Rebuild failed, retry from Content."}
    return { success: true };
  } catch (err: any) {
    return { success: false, message: err.message || "Failed to save questions" };
  }
}

/**
 * Fetch all approved individual papers matching a cohort `(department_id, semester, exam_type, exam_year)`,
 * sorted serial-wise by `paper_code` (natural numeric/alphanumeric order).
 */
export async function getCohortBundlePapers(params: {
  departmentId?: string;
  semester: number;
  examType: string;
  year: number;
}): Promise<QuestionPaper[]> {
  if (!params.departmentId || !isUuid(params.departmentId)) return [];
  try {
    const { data, error } = await supabase
      .from("question_papers")
      .select(`
        id,
        slug,
        department_id,
        subject_name,
        paper_code,
        semester,
        semester_id,
        exam_year,
        exam_type,
        title,
        note,
        status,
        uploaded_by_name,
        ocr_status,
        approved_at,
        created_at,
        departments ( id, name, short_name, slug, program_level ),
        paper_images ( id, storage_key, page_number, file_size )
      `)
      .eq("department_id", params.departmentId)
      .eq("semester", params.semester)
      .eq("exam_type", params.examType)
      .eq("exam_year", params.year)
      .eq("status", "approved");

    if (error || !data) return [];

    const mapped: QuestionPaper[] = data.map((row: any) => {
      const sortedImages = (row.paper_images || []).sort(
        (a: any, b: any) => a.page_number - b.page_number
      );
      const pages = sortedImages.map((img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`);
      const deptObj = Array.isArray(row.departments) ? row.departments[0] : row.departments;
      const deptSlug = deptObj?.slug || "general";
      const deptShort = deptObj?.short_name || deptObj?.name || "MPC";
      const subjectName = row.subject_name || "Paper";
      const paperCode = row.paper_code || undefined;

      return {
        id: row.id,
        slug: row.slug,
        courseId: deptSlug,
        course: deptShort,
        courseName: deptObj?.name,
        departmentId: row.department_id,
        departmentName: deptObj?.name,
        paperId: row.id,
        paperName: subjectName,
        paperCode,
        shortTag: paperCode,
        title: row.title || formatQuestionPaperTitle(deptShort, row.semester || 1, subjectName),
        semester: Number(row.semester) || 1,
        semesterId: row.semester_id,
        year: Number(row.exam_year),
        examType: row.exam_type || "Semester",
        note: row.note,
        status: row.status,
        uploadedByName: row.uploaded_by_name || "Student Contributor",
        ocrStatus: row.ocr_status || "pending",
        pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
        pageCount: pages.length,
        uploadedAt: row.approved_at || row.created_at,
        subject: subjectName,
        subjectShort: paperCode || subjectName,
        subjectId: row.id,
        collegeId: "mpc",
        college: "MPC Autonomous College",
      };
    });

    return mapped.sort((a, b) => {
      const codeA = (a.paperCode || a.paperName || "").trim();
      const codeB = (b.paperCode || b.paperName || "").trim();
      return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: "base" });
    });
  } catch (err) {
    console.warn("[QuestionPaperService] Error fetching cohort bundle:", err);
    return [];
  }
}
