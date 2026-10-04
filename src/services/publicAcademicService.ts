import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { formatQuestionPaperTitle } from "@/lib/format";
import type { College, Course, CourseType, QuestionPaper, Semester, SubjectType } from "@/types";
import { getCollege, getColleges } from "./collegeService";
import { R2_PUBLIC_BASE, byNewest } from "./questionPaperService";

export interface PublicDegreeWithCount extends CourseType {
  courseCount: number;
}

export interface PublicStreamWithCount extends SubjectType {
  courseCount: number;
}

export interface PublicCollegeOverview {
  college: College;
  degrees: PublicDegreeWithCount[];
  popularCourses: Course[];
  totalCourses: number;
  totalQuestionPapers: number;
}

export interface PublicSemesterPaperSummary {
  id: string;
  name: string;
  slug: string;
  code?: string;
  shortTag?: string;
  questionPaperCount: number;
  years: number[];
  examTypes: string[];
}

export interface PublicSemesterDetail {
  college: College;
  course: Course;
  semester: Semester;
  papers: PublicSemesterPaperSummary[];
}

export interface PublicPaperDetail {
  college: College;
  course: Course;
  semester: Semester;
  paper: {
    id: string;
    name: string;
    slug: string;
    code?: string;
    shortTag?: string;
  };
  questionPapers: QuestionPaper[];
}

/**
 * Fetch all active colleges for the public directory
 */
export async function getPublicColleges(): Promise<College[]> {
  return getColleges();
}

/**
 * Fetch a single active college by slug or UUID
 */
export async function getPublicCollegeBySlug(slug: string): Promise<College | null> {
  try {
    const college = await getCollege(slug);
    if (college && college.isActive) {
      return college;
    }
  } catch (err) {
    console.warn(`[PublicAcademicService] College not found for slug "${slug}":`, err);
  }
  return null;
}

/**
 * Fetch public college overview with real database-derived counts
 */
export async function getPublicCollegeOverview(collegeSlug: string): Promise<PublicCollegeOverview | null> {
  const college = await getPublicCollegeBySlug(collegeSlug);
  if (!college) return null;

  try {
    // 1. Fetch courses for this college
    const { data: coursesData, error: coursesError } = await supabase
      .from("courses")
      .select(`
        id,
        college_id,
        course_type_id,
        subject_type_id,
        name,
        short_name,
        slug,
        mode,
        duration_semesters,
        sort_order,
        description,
        is_active,
        course_types ( id, name, slug, sort_order, is_active ),
        subject_types ( id, name, slug, sort_order, is_active )
      `)
      .eq("college_id", college.id)
      .eq("is_active", true)
      .order("sort_order");

    const courses = !coursesError && coursesData ? coursesData : [];

    // 2. Count courses per degree type
    const degreeCounts = new Map<string, number>();
    courses.forEach((c: any) => {
      const typeId = c.course_type_id;
      if (typeId) {
        degreeCounts.set(typeId, (degreeCounts.get(typeId) || 0) + 1);
      }
    });

    // 3. Fetch Degree Types explicitly enabled for this college
    const { data: assocTypes } = await supabase
      .from("college_degree_types")
      .select(`
        course_type_id,
        is_active,
        course_types ( id, name, slug, description, sort_order, is_active )
      `)
      .eq("college_id", college.id)
      .eq("is_active", true);

    let rawDegrees: any[] = [];
    if (assocTypes && assocTypes.length > 0) {
      rawDegrees = assocTypes.map((a: any) => a.course_types).filter(Boolean);
    } else {
      // Fallback: derive from courses used by this college
      const seenDegreeIds = new Set<string>();
      courses.forEach((c: any) => {
        if (c.course_types && !seenDegreeIds.has(c.course_types.id)) {
          seenDegreeIds.add(c.course_types.id);
          rawDegrees.push(c.course_types);
        }
      });
    }

    const degrees: PublicDegreeWithCount[] = rawDegrees
      .filter((d: any) => d.is_active ?? true)
      .map((d: any) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description,
        sortOrder: d.sort_order || 0,
        isActive: true,
        courseCount: degreeCounts.get(d.id) || 0,
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    // 4. Count approved question papers for this college
    const { count: qpCount } = await supabase
      .from("question_papers")
      .select("id", { count: "exact", head: true })
      .eq("college_id", college.id)
      .eq("status", "approved");

    // 5. Popular / preview courses (up to 8)
    const popularCourses: Course[] = courses.slice(0, 8).map((c: any) => ({
      id: c.slug || c.id,
      code: c.short_name || c.slug?.toUpperCase() || "COURSE",
      name: c.name,
      semesters: c.duration_semesters || 6,
      durationSemesters: c.duration_semesters || 6,
      collegeId: c.college_id,
      college: college.shortName || college.name,
      courseTypeId: c.course_type_id,
      subjectTypeId: c.subject_type_id,
      mode: c.mode || "Regular",
      sortOrder: c.sort_order || 0,
      slug: c.slug,
      isActive: c.is_active,
    }));

    return {
      college,
      degrees,
      popularCourses,
      totalCourses: courses.length,
      totalQuestionPapers: qpCount || 0,
    };
  } catch (err) {
    console.error("[PublicAcademicService] Error in getPublicCollegeOverview:", err);
    return null;
  }
}

/**
 * Fetch Degree Type details with associated streams and courses for this college
 */
export async function getPublicDegreeTypeDetails(params: {
  collegeSlug: string;
  degreeSlug: string;
}): Promise<{
  college: College;
  degree: CourseType;
  streams: PublicStreamWithCount[];
  courses: Course[];
} | null> {
  const college = await getPublicCollegeBySlug(params.collegeSlug);
  if (!college) return null;

  try {
    // 1. Resolve degree type
    const cleanDegree = sanitizeSlugOrCode(params.degreeSlug);
    const { data: degreeRow } = await supabase
      .from("course_types")
      .select("id, name, slug, description, sort_order, is_active")
      .or(`slug.ilike.${cleanDegree},name.ilike.${cleanDegree}`)
      .eq("is_active", true)
      .maybeSingle();

    if (!degreeRow) return null;

    const degree: CourseType = {
      id: degreeRow.id,
      name: degreeRow.name,
      slug: degreeRow.slug,
      description: degreeRow.description,
      sortOrder: degreeRow.sort_order,
      isActive: degreeRow.is_active,
    };

    // 2. Fetch courses for this college + degree
    const { data: coursesData } = await supabase
      .from("courses")
      .select(`
        id,
        college_id,
        course_type_id,
        subject_type_id,
        name,
        short_name,
        slug,
        mode,
        duration_semesters,
        sort_order,
        description,
        is_active,
        subject_types ( id, name, slug, sort_order, is_active )
      `)
      .eq("college_id", college.id)
      .eq("course_type_id", degree.id)
      .eq("is_active", true)
      .order("sort_order");

    const coursesList = coursesData || [];

    // Count courses per stream
    const streamCounts = new Map<string, number>();
    coursesList.forEach((c: any) => {
      if (c.subject_type_id) {
        streamCounts.set(c.subject_type_id, (streamCounts.get(c.subject_type_id) || 0) + 1);
      }
    });

    // 3. Fetch Streams enabled for this college + degree in college_degree_subject_types
    const { data: assocStreams } = await supabase
      .from("college_degree_subject_types")
      .select(`
        subject_type_id,
        is_active,
        subject_types ( id, name, slug, description, sort_order, is_active )
      `)
      .eq("college_id", college.id)
      .eq("course_type_id", degree.id)
      .eq("is_active", true);

    let rawStreams: any[] = [];
    if (assocStreams && assocStreams.length > 0) {
      rawStreams = assocStreams.map((a: any) => a.subject_types).filter(Boolean);
    } else {
      // Fallback to streams actually present in courses for this degree
      const seen = new Set<string>();
      coursesList.forEach((c: any) => {
        if (c.subject_types && !seen.has(c.subject_types.id)) {
          seen.add(c.subject_types.id);
          rawStreams.push(c.subject_types);
        }
      });
    }

    const streams: PublicStreamWithCount[] = rawStreams
      .filter((s: any) => s.is_active ?? true)
      .map((s: any) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        description: s.description,
        sortOrder: s.sort_order || 0,
        isActive: true,
        courseCount: streamCounts.get(s.id) || 0,
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const mappedCourses: Course[] = coursesList.map((c: any) => ({
      id: c.slug || c.id,
      code: c.short_name || c.slug?.toUpperCase() || "COURSE",
      name: c.name,
      semesters: c.duration_semesters || 6,
      durationSemesters: c.duration_semesters || 6,
      collegeId: c.college_id,
      college: college.shortName || college.name,
      courseTypeId: c.course_type_id,
      subjectTypeId: c.subject_type_id,
      mode: c.mode || "Regular",
      sortOrder: c.sort_order || 0,
      slug: c.slug,
      isActive: c.is_active,
    }));

    return {
      college,
      degree,
      streams,
      courses: mappedCourses,
    };
  } catch (err) {
    console.error("[PublicAcademicService] Error in getPublicDegreeTypeDetails:", err);
    return null;
  }
}

/**
 * Fetch Stream / Academic Category details with courses for this college + degree
 */
export async function getPublicStreamDetails(params: {
  collegeSlug: string;
  degreeSlug?: string;
  streamSlug: string;
}): Promise<{
  college: College;
  degree: CourseType;
  stream: SubjectType;
  courses: Course[];
} | null> {
  const college = await getPublicCollegeBySlug(params.collegeSlug);
  if (!college) return null;

  try {
    // 1. Resolve Stream
    const cleanStream = sanitizeSlugOrCode(params.streamSlug);
    const { data: streamRow } = await supabase
      .from("subject_types")
      .select("id, name, slug, description, sort_order, is_active")
      .or(`slug.ilike.${cleanStream},name.ilike.${cleanStream}`)
      .eq("is_active", true)
      .maybeSingle();

    if (!streamRow) return null;

    const stream: SubjectType = {
      id: streamRow.id,
      name: streamRow.name,
      slug: streamRow.slug,
      description: streamRow.description,
      sortOrder: streamRow.sort_order,
      isActive: streamRow.is_active,
    };

    // 2. Resolve Degree if provided, else infer from stream association
    let degreeRow: any = null;
    if (params.degreeSlug) {
      const cleanDegree = sanitizeSlugOrCode(params.degreeSlug);
      const { data } = await supabase
        .from("course_types")
        .select("id, name, slug, description, sort_order, is_active")
        .or(`slug.ilike.${cleanDegree},name.ilike.${cleanDegree}`)
        .eq("is_active", true)
        .maybeSingle();
      degreeRow = data;
    }

    if (!degreeRow) {
      // Find degree associated with this stream for this college
      const { data: assoc } = await supabase
        .from("college_degree_subject_types")
        .select("course_types(id, name, slug, description, sort_order, is_active)")
        .eq("college_id", college.id)
        .eq("subject_type_id", stream.id)
        .maybeSingle();

      degreeRow = assoc?.course_types;
    }

    const degree: CourseType = degreeRow
      ? {
          id: degreeRow.id,
          name: degreeRow.name,
          slug: degreeRow.slug,
          description: degreeRow.description,
          sortOrder: degreeRow.sort_order,
          isActive: degreeRow.is_active,
        }
      : { id: "ug", name: "UG", slug: "ug", sortOrder: 1, isActive: true };

    // 3. Fetch courses
    let query = supabase
      .from("courses")
      .select(`
        id,
        college_id,
        course_type_id,
        subject_type_id,
        name,
        short_name,
        slug,
        mode,
        duration_semesters,
        sort_order,
        description,
        is_active
      `)
      .eq("college_id", college.id)
      .eq("subject_type_id", stream.id)
      .eq("is_active", true)
      .order("sort_order");

    if (degree.id) {
      query = query.eq("course_type_id", degree.id);
    }

    const { data: coursesData } = await query;

    const courses: Course[] = (coursesData || []).map((c: any) => ({
      id: c.slug || c.id,
      code: c.short_name || c.slug?.toUpperCase() || "COURSE",
      name: c.name,
      semesters: c.duration_semesters || 6,
      durationSemesters: c.duration_semesters || 6,
      collegeId: c.college_id,
      college: college.shortName || college.name,
      courseTypeId: c.course_type_id,
      subjectTypeId: c.subject_type_id,
      mode: c.mode || "Regular",
      sortOrder: c.sort_order || 0,
      slug: c.slug,
      isActive: c.is_active,
    }));

    return {
      college,
      degree,
      stream,
      courses,
    };
  } catch (err) {
    console.error("[PublicAcademicService] Error in getPublicStreamDetails:", err);
    return null;
  }
}

/**
 * Fetch all active courses for a college with optional degree/stream/search filters
 */
export async function getPublicCollegeCourses(params: {
  collegeSlug: string;
  degreeSlug?: string;
  streamSlug?: string;
  search?: string;
}): Promise<{
  college: College;
  courses: Course[];
  degrees: CourseType[];
  streams: SubjectType[];
} | null> {
  const college = await getPublicCollegeBySlug(params.collegeSlug);
  if (!college) return null;

  try {
    let query = supabase
      .from("courses")
      .select(`
        id,
        college_id,
        course_type_id,
        subject_type_id,
        name,
        short_name,
        slug,
        mode,
        duration_semesters,
        sort_order,
        description,
        is_active,
        course_types ( id, name, slug, sort_order, is_active ),
        subject_types ( id, name, slug, sort_order, is_active )
      `)
      .eq("college_id", college.id)
      .eq("is_active", true)
      .order("sort_order");

    const { data: coursesData } = await query;
    const rawCourses = coursesData || [];

    // Collect distinct degree types & streams present for this college
    const degreeMap = new Map<string, CourseType>();
    const streamMap = new Map<string, SubjectType>();

    rawCourses.forEach((c: any) => {
      if (c.course_types) {
        degreeMap.set(c.course_types.id, {
          id: c.course_types.id,
          name: c.course_types.name,
          slug: c.course_types.slug,
          sortOrder: c.course_types.sort_order || 0,
          isActive: true,
        });
      }
      if (c.subject_types) {
        streamMap.set(c.subject_types.id, {
          id: c.subject_types.id,
          name: c.subject_types.name,
          slug: c.subject_types.slug,
          sortOrder: c.subject_types.sort_order || 0,
          isActive: true,
        });
      }
    });

    let filtered = rawCourses;

    if (params.degreeSlug && params.degreeSlug !== "all") {
      filtered = filtered.filter((c: any) => c.course_types?.slug?.toLowerCase() === params.degreeSlug?.toLowerCase());
    }

    if (params.streamSlug && params.streamSlug !== "all") {
      filtered = filtered.filter((c: any) => c.subject_types?.slug?.toLowerCase() === params.streamSlug?.toLowerCase());
    }

    if (params.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim();
      filtered = filtered.filter(
        (c: any) =>
          c.name.toLowerCase().includes(q) ||
          c.short_name?.toLowerCase().includes(q) ||
          c.slug?.toLowerCase().includes(q)
      );
    }

    const courses: Course[] = filtered.map((c: any) => ({
      id: c.slug || c.id,
      code: c.short_name || c.slug?.toUpperCase() || "COURSE",
      name: c.name,
      semesters: c.duration_semesters || 6,
      durationSemesters: c.duration_semesters || 6,
      collegeId: c.college_id,
      college: college.shortName || college.name,
      courseTypeId: c.course_type_id,
      subjectTypeId: c.subject_type_id,
      mode: c.mode || "Regular",
      sortOrder: c.sort_order || 0,
      slug: c.slug,
      isActive: c.is_active,
    }));

    return {
      college,
      courses,
      degrees: Array.from(degreeMap.values()).sort((a, b) => a.sortOrder - b.sortOrder),
      streams: Array.from(streamMap.values()).sort((a, b) => a.sortOrder - b.sortOrder),
    };
  } catch (err) {
    console.error("[PublicAcademicService] Error in getPublicCollegeCourses:", err);
    return null;
  }
}

/**
 * Fetch Course details within a College, including semester list and paper count
 */
export async function getPublicCourseDetails(params: {
  collegeSlug: string;
  courseSlug: string;
}): Promise<{
  college: College;
  course: Course;
  degree?: CourseType;
  stream?: SubjectType;
  semesters: Array<{
    semesterNumber: number;
    name: string;
    paperCount: number;
    years: number[];
  }>;
  totalQuestionPapers: number;
} | null> {
  const college = await getPublicCollegeBySlug(params.collegeSlug);
  if (!college) return null;

  try {
    const cleanCourse = sanitizeSlugOrCode(params.courseSlug);
    let query = supabase
      .from("courses")
      .select(`
        id,
        college_id,
        course_type_id,
        subject_type_id,
        name,
        short_name,
        slug,
        mode,
        duration_semesters,
        description,
        is_active,
        course_types ( id, name, slug, sort_order ),
        subject_types ( id, name, slug, sort_order )
      `)
      .eq("college_id", college.id);

    query = isUuid(params.courseSlug)
      ? query.eq("id", params.courseSlug)
      : query.or(`slug.ilike.${cleanCourse},short_name.ilike.${cleanCourse}`);

    const { data: courseRow } = await query.maybeSingle();
    if (!courseRow || !courseRow.is_active) return null;

    const course: Course = {
      id: courseRow.slug || courseRow.id,
      code: courseRow.short_name || courseRow.slug?.toUpperCase() || "COURSE",
      name: courseRow.name,
      semesters: courseRow.duration_semesters || 6,
      durationSemesters: courseRow.duration_semesters || 6,
      collegeId: courseRow.college_id,
      college: college.shortName || college.name,
      courseTypeId: courseRow.course_type_id,
      subjectTypeId: courseRow.subject_type_id,
      mode: courseRow.mode || "Regular",
      slug: courseRow.slug,
      isActive: courseRow.is_active,
      description: courseRow.description,
    };

    // Fetch approved question papers for this course
    const { data: qpsData } = await supabase
      .from("question_papers")
      .select("id, semester, year")
      .eq("course_id", courseRow.id)
      .eq("status", "approved");

    const qps = qpsData || [];
    const duration = courseRow.duration_semesters || 6;

    // Semester breakdown
    const semesters = Array.from({ length: duration }, (_, i) => {
      const semNum = i + 1;
      const semQps = qps.filter((q: any) => q.semester === semNum);
      const distinctYears = Array.from(new Set(semQps.map((q: any) => q.year))).sort((a: any, b: any) => b - a) as number[];

      return {
        semesterNumber: semNum,
        name: `Semester ${semNum}`,
        paperCount: semQps.length,
        years: distinctYears,
      };
    });

    const ctRaw: any = Array.isArray(courseRow.course_types) ? courseRow.course_types[0] : courseRow.course_types;
    const degree: CourseType | undefined = ctRaw
      ? {
          id: ctRaw.id,
          name: ctRaw.name,
          slug: ctRaw.slug,
          sortOrder: ctRaw.sort_order || 0,
          isActive: true,
        }
      : undefined;

    const stRaw: any = Array.isArray(courseRow.subject_types) ? courseRow.subject_types[0] : courseRow.subject_types;
    const stream: SubjectType | undefined = stRaw
      ? {
          id: stRaw.id,
          name: stRaw.name,
          slug: stRaw.slug,
          sortOrder: stRaw.sort_order || 0,
          isActive: true,
        }
      : undefined;

    return {
      college,
      course,
      degree,
      stream,
      semesters,
      totalQuestionPapers: qps.length,
    };
  } catch (err) {
    console.error("[PublicAcademicService] Error in getPublicCourseDetails:", err);
    return null;
  }
}

/**
 * Fetch distinct papers/subjects for a specific Course + Semester within a College
 */
export async function getPublicSemesterDetails(params: {
  collegeSlug: string;
  courseSlug: string;
  semesterNumber: number;
}): Promise<PublicSemesterDetail | null> {
  const college = await getPublicCollegeBySlug(params.collegeSlug);
  if (!college) return null;

  try {
    const cleanCourse = sanitizeSlugOrCode(params.courseSlug);
    let courseQuery = supabase
      .from("courses")
      .select("id, college_id, name, short_name, slug, duration_semesters, is_active")
      .eq("college_id", college.id);

    courseQuery = isUuid(params.courseSlug)
      ? courseQuery.eq("id", params.courseSlug)
      : courseQuery.or(`slug.ilike.${cleanCourse},short_name.ilike.${cleanCourse}`);

    const { data: courseRow } = await courseQuery.maybeSingle();
    if (!courseRow || !courseRow.is_active) return null;

    const maxSem = courseRow.duration_semesters || 6;
    if (params.semesterNumber < 1 || params.semesterNumber > maxSem) {
      return null;
    }

    const course: Course = {
      id: courseRow.slug || courseRow.id,
      code: courseRow.short_name || courseRow.slug?.toUpperCase() || "COURSE",
      name: courseRow.name,
      semesters: maxSem,
      durationSemesters: maxSem,
      collegeId: courseRow.college_id,
      college: college.shortName || college.name,
      slug: courseRow.slug,
      isActive: courseRow.is_active,
    };

    const semester: Semester = {
      id: `sem-${params.semesterNumber}`,
      courseId: courseRow.id,
      semesterNumber: params.semesterNumber,
      name: `Semester ${params.semesterNumber}`,
      sortOrder: params.semesterNumber,
      isActive: true,
      isArchived: false,
    };

    // 1. Fetch question papers for this course + semester
    const { data: qpsData } = await supabase
      .from("question_papers")
      .select(`
        id,
        paper_id,
        paper_code,
        year,
        exam_type,
        papers ( id, name, slug, code, short_tag )
      `)
      .eq("course_id", courseRow.id)
      .eq("semester", params.semesterNumber)
      .eq("status", "approved");

    const papersMap = new Map<string, PublicSemesterPaperSummary>();

    (qpsData || []).forEach((row: any) => {
      const p = row.papers;
      const paperId = p?.id || row.paper_id;
      if (!paperId) return;

      const slug = p?.slug || row.paper_code?.toLowerCase() || paperId;
      const name = p?.name || "Subject";
      const code = row.paper_code || p?.code || undefined;
      const shortTag = p?.short_tag || undefined;

      const existing = papersMap.get(paperId) || {
        id: paperId,
        name,
        slug,
        code,
        shortTag,
        questionPaperCount: 0,
        years: [] as number[],
        examTypes: [] as string[],
      };

      existing.questionPaperCount += 1;
      if (row.year && !existing.years.includes(row.year)) {
        existing.years.push(row.year);
      }
      if (row.exam_type && !existing.examTypes.includes(row.exam_type)) {
        existing.examTypes.push(row.exam_type);
      }

      papersMap.set(paperId, existing);
    });

    const papers = Array.from(papersMap.values()).map((p) => ({
      ...p,
      years: p.years.sort((a, b) => b - a),
    })).sort((a, b) => a.name.localeCompare(b.name));

    return {
      college,
      course,
      semester,
      papers,
    };
  } catch (err) {
    console.error("[PublicAcademicService] Error in getPublicSemesterDetails:", err);
    return null;
  }
}

/**
 * Fetch Question Papers for a specific Subject / Paper within a Course Semester
 */
export async function getPublicPaperDetail(params: {
  collegeSlug: string;
  courseSlug: string;
  semesterNumber: number;
  paperSlug: string;
}): Promise<PublicPaperDetail | null> {
  const college = await getPublicCollegeBySlug(params.collegeSlug);
  if (!college) return null;

  try {
    const cleanCourse = sanitizeSlugOrCode(params.courseSlug);
    let courseQuery = supabase
      .from("courses")
      .select("id, college_id, name, short_name, slug, duration_semesters, is_active")
      .eq("college_id", college.id);

    courseQuery = isUuid(params.courseSlug)
      ? courseQuery.eq("id", params.courseSlug)
      : courseQuery.or(`slug.ilike.${cleanCourse},short_name.ilike.${cleanCourse}`);

    const { data: courseRow } = await courseQuery.maybeSingle();
    if (!courseRow || !courseRow.is_active) return null;

    const course: Course = {
      id: courseRow.slug || courseRow.id,
      code: courseRow.short_name || courseRow.slug?.toUpperCase() || "COURSE",
      name: courseRow.name,
      semesters: courseRow.duration_semesters || 6,
      durationSemesters: courseRow.duration_semesters || 6,
      collegeId: courseRow.college_id,
      college: college.shortName || college.name,
      slug: courseRow.slug,
      isActive: courseRow.is_active,
    };

    const semester: Semester = {
      id: `sem-${params.semesterNumber}`,
      courseId: courseRow.id,
      semesterNumber: params.semesterNumber,
      name: `Semester ${params.semesterNumber}`,
      sortOrder: params.semesterNumber,
      isActive: true,
      isArchived: false,
    };

    // Resolve paper by slug or id
    const cleanPaper = sanitizeSlugOrCode(params.paperSlug);
    let paperQuery = supabase
      .from("papers")
      .select("id, name, slug, code, short_tag")
      .or(`slug.ilike.${cleanPaper},code.ilike.${cleanPaper}`);

    if (isUuid(params.paperSlug)) {
      paperQuery = paperQuery.or(`id.eq.${params.paperSlug}`);
    }

    const { data: paperRow } = await paperQuery.maybeSingle();
    if (!paperRow) return null;

    // Fetch approved question papers matching this course, semester and paper
    const { data: qpsData, error: qpErr } = await supabase
      .from("question_papers")
      .select(`
        id,
        college_id,
        course_id,
        paper_id,
        paper_code,
        semester,
        year,
        exam_type,
        title,
        note,
        status,
        created_at,
        uploaded_by_name,
        paper_images ( id, storage_key, page_number )
      `)
      .eq("course_id", courseRow.id)
      .eq("semester", params.semesterNumber)
      .eq("paper_id", paperRow.id)
      .eq("status", "approved")
      .order("year", { ascending: false });

    if (qpErr || !qpsData) return null;

    const questionPapers: QuestionPaper[] = qpsData.map((row: any) => {
      const sortedImages = (row.paper_images || []).sort(
        (a: any, b: any) => a.page_number - b.page_number
      );
      const pages = sortedImages.map(
        (img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`
      );

      return {
        id: row.id,
        courseId: course.slug || course.id,
        course: course.code || course.name || "COURSE",
        courseName: course.name,
        paperId: paperRow.id,
        paperName: paperRow.name,
        paperCode: row.paper_code || paperRow.code,
        shortTag: paperRow.short_tag,
        title: row.title || formatQuestionPaperTitle(course.code || course.name, params.semesterNumber, paperRow.name),
        semester: params.semesterNumber,
        year: row.year,
        examType: row.exam_type || "Regular",
        note: row.note,
        status: row.status,
        uploadedByName: row.uploaded_by_name || "Student Contributor",
        pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
        pageCount: pages.length,
        uploadedAt: row.created_at,
        subject: paperRow.name,
        subjectShort: paperRow.short_tag || paperRow.name,
        subjectId: paperRow.id,
        collegeId: college.id,
        college: college.shortName || college.name || "MPC",
      };
    }).sort(byNewest);

    return {
      college,
      course,
      semester,
      paper: {
        id: paperRow.id,
        name: paperRow.name,
        slug: paperRow.slug,
        code: paperRow.code,
        shortTag: paperRow.short_tag,
      },
      questionPapers,
    };
  } catch (err) {
    console.error("[PublicAcademicService] Error in getPublicPaperDetail:", err);
    return null;
  }
}
