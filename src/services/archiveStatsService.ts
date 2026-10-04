import { supabase } from "@/lib/supabase";
import { getCourses } from "./courseService";
import type { Course } from "@/types";

export interface ArchiveStats {
  totalPapers: number;
  totalCourses: number;
  years: number[];
  earliestYear: number | null;
  latestYear: number | null;
  yearRange: string;
  examTypes: string[];
  totalSessions: number;
  examSessionsSummary: string;
}

export interface ProgrammeGroup {
  num: string;
  key: string;
  title: string;
  count: number;
  list: string;
  path: string;
  tag: string;
}

/**
 * Fetch centralized, database-driven archive statistics directly from Supabase.
 * Uses lightweight COUNT and metadata queries.
 */
export async function getArchiveStats(collegeId?: string): Promise<ArchiveStats> {
  try {
    let papersCountQuery = supabase
      .from("question_papers")
      .select("*", { count: "exact", head: true })
      .eq("status", "approved");

    let coursesCountQuery = supabase
      .from("courses")
      .select("*", { count: "exact", head: true })
      .eq("is_active", true);

    let sessionsQuery = supabase
      .from("question_papers")
      .select("year, exam_type")
      .eq("status", "approved");

    if (collegeId) {
      papersCountQuery = papersCountQuery.eq("college_id", collegeId);
      coursesCountQuery = coursesCountQuery.eq("college_id", collegeId);
      sessionsQuery = sessionsQuery.eq("college_id", collegeId);
    }

    const [papersCountRes, coursesCountRes, sessionsRes] = await Promise.all([
      papersCountQuery,
      coursesCountQuery,
      sessionsQuery,
    ]);

    const totalPapers = papersCountRes.count ?? 0;
    const totalCourses = coursesCountRes.count ?? 0;

    const sessionRows = sessionsRes.data ?? [];
    const yearSet = new Set<number>();
    const examTypeSet = new Set<string>();
    const sessionCombos = new Set<string>();

    sessionRows.forEach((row: { year?: number; exam_type?: string }) => {
      if (row.year) {
        yearSet.add(row.year);
        if (row.exam_type) {
          sessionCombos.add(`${row.year}-${row.exam_type}`);
        }
      }
      if (row.exam_type) {
        examTypeSet.add(row.exam_type);
      }
    });

    const years = Array.from(yearSet).sort((a, b) => b - a);
    const examTypes = Array.from(examTypeSet);
    const earliestYear = years.length > 0 ? years[years.length - 1] : null;
    const latestYear = years.length > 0 ? years[0] : null;

    let yearRange = "";
    if (earliestYear && latestYear) {
      yearRange = earliestYear === latestYear ? String(earliestYear) : `${earliestYear} to ${latestYear}`;
    }

    const examTypesFormatted = examTypes.length > 0 ? examTypes.join(" & ") : "Regular & Back";
    const examSessionsSummary = yearRange ? `${yearRange} ${examTypesFormatted}` : "Regular & Back Examination";
    const totalSessions = sessionCombos.size > 0 ? sessionCombos.size : years.length;

    return {
      totalPapers,
      totalCourses,
      years,
      earliestYear,
      latestYear,
      yearRange,
      examTypes,
      totalSessions,
      examSessionsSummary,
    };
  } catch (err) {
    console.warn("[archiveStatsService] Fallback for archive stats:", err);
    return {
      totalPapers: 0,
      totalCourses: 0,
      years: [],
      earliestYear: null,
      latestYear: null,
      yearRange: "",
      examTypes: [],
      totalSessions: 0,
      examSessionsSummary: "Regular & Back Examination",
    };
  }
}

/**
 * Derives dynamic programme groups from the authoritative academic master courses.
 */
export async function getProgrammeGroups(): Promise<ProgrammeGroup[]> {
  try {
    const courses = await getCourses();

    const ugCourses = courses.filter((c: Course) => {
      const slug = (c.slug || c.id || "").toLowerCase();
      const typeId = c.courseTypeId;
      return (
        typeId === "ef97a677-084e-4be5-a64a-94b9d9f2b3a0" ||
        slug.startsWith("ug-") ||
        ["bca", "bba", "bcom", "bsc", "ba"].some((prefix) => slug.includes(prefix))
      );
    });

    const pgCourses = courses.filter((c: Course) => {
      const slug = (c.slug || c.id || "").toLowerCase();
      const typeId = c.courseTypeId;
      return (
        typeId === "9c6df462-b081-4128-bac1-5c55963ac4f9" ||
        slug.startsWith("pg-") ||
        slug.startsWith("msc-") ||
        slug.startsWith("ma-") ||
        ["mca", "mba", "mcom", "pgdca", "msw"].some((prefix) => slug.includes(prefix))
      );
    });

    const sfcCourses = courses.filter((c: Course) => {
      const slug = (c.slug || c.id || "").toLowerCase();
      return (
        Boolean(c.mode && (c.mode.includes("Self-Financing") || c.mode.includes("SFC") || c.mode.includes("PPP"))) ||
        ["bca", "bba", "bsc-cs", "bsc-itm", "bsc-ds", "mca", "mba", "pgdca", "msw"].some((k) => slug.includes(k)) ||
        slug.includes("-sfc")
      );
    });

    const phdCourses = courses.filter((c: Course) => {
      const slug = (c.slug || c.id || "").toLowerCase();
      const typeId = c.courseTypeId;
      return (
        typeId === "3d2c0d84-448a-4d2e-8509-42a63017fd34" ||
        slug.startsWith("phd-") ||
        slug.startsWith("pre-phd")
      );
    });

    // Helper to extract clean degree codes/short names for representative sample text
    const sampleList = (items: Course[], fallback: string) => {
      const names = items
        .map((c) => c.code || c.name)
        .filter((n, idx, arr) => arr.indexOf(n) === idx)
        .slice(0, 5);
      return names.length > 0 ? names.join(" · ") : fallback;
    };

    return [
      {
        num: "01",
        key: "ug",
        title: "Undergraduate",
        count: ugCourses.length,
        list: sampleList(ugCourses, "BA · B.Sc · B.Com · BCA · BBA"),
        path: "/courses?category=ug",
        tag: `Explore ${ugCourses.length} UG Degrees`,
      },
      {
        num: "02",
        key: "pg",
        title: "Postgraduate",
        count: pgCourses.length,
        list: sampleList(pgCourses, "MA · M.Sc · M.Com · MCA · MBA"),
        path: "/courses?category=pg",
        tag: `Explore ${pgCourses.length} Master Degrees`,
      },
      {
        num: "03",
        key: "professional",
        title: "Self-Financing / SFC",
        count: sfcCourses.length,
        list: sampleList(sfcCourses, "BCA · BBA · B.Sc ITM · MCA · MBA"),
        path: "/courses?category=professional",
        tag: `Explore ${sfcCourses.length} Professional Tracks`,
      },
      {
        num: "04",
        key: "pre-phd",
        title: "Pre-Ph.D. / Research",
        count: phdCourses.length,
        list: sampleList(phdCourses, "Commerce · Philosophy · History · Pol. Science"),
        path: "/courses?category=pre-phd",
        tag: `Explore ${phdCourses.length} Research Programs`,
      },
    ];
  } catch (err) {
    console.warn("[archiveStatsService] Fallback for programme groups:", err);
    return [];
  }
}
