import { supabase } from "@/lib/supabase";
import { getAvailableFacets } from "./questionPaperService";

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
 * Fetch MPC Autonomous College archive statistics strictly from populated facets & v2 tables.
 */
export async function getArchiveStats(_unused?: string): Promise<ArchiveStats> {
  try {
    const [facets, papersCountRes, deptsCountRes] = await Promise.all([
      getAvailableFacets(),
      supabase
        .from("question_papers")
        .select("id", { count: "exact", head: true })
        .eq("status", "approved"),
      supabase
        .from("departments")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true),
    ]);

    const years = facets.years.filter((y) => y.count > 0).map((y) => y.year);
    const examTypes = facets.examTypes.map((e) => e.name);
    const totalPapers =
      papersCountRes.count ??
      facets.departments.reduce((sum, d) => sum + d.count, 0);
    const totalCourses = deptsCountRes.count ?? facets.departments.length;

    const earliestYear = years.length > 0 ? years[years.length - 1] : null;
    const latestYear = years.length > 0 ? years[0] : null;

    let yearRange = "";
    if (earliestYear && latestYear) {
      yearRange =
        earliestYear === latestYear ? String(earliestYear) : `${earliestYear} to ${latestYear}`;
    }

    const examTypesFormatted =
      examTypes.length > 0 ? examTypes.join(" & ") : "Regular & Back";
    const examSessionsSummary = yearRange
      ? `${yearRange} ${examTypesFormatted}`
      : "Regular & Back Examination";

    return {
      totalPapers,
      totalCourses,
      years,
      earliestYear,
      latestYear,
      yearRange,
      examTypes,
      totalSessions: years.length,
      examSessionsSummary,
    };
  } catch (err) {
    console.warn("[archiveStatsService] Failed loading archive stats:", err);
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
 * Derives 4 clean editorial programme cards for the Home Programme Directory,
 * all routing directly to `/questions` (zero `/courses` links).
 */
export async function getProgrammeGroups(): Promise<ProgrammeGroup[]> {
  try {
    const facets = await getAvailableFacets();
    const depts = facets.departments;

    const ugDepts = depts.filter((d) => d.programLevel === "UG");
    const pgDepts = depts.filter((d) => d.programLevel === "PG");
    const sfcDepts = depts.filter(
      (d) => d.slug.includes("-sfc") || d.name.includes("SFC") || d.name.includes("BCA") || d.name.includes("BBA") || d.name.includes("MCA") || d.name.includes("MBA") || d.name.includes("PGDCA")
    );
    const scienceDepts = depts.filter(
      (d) =>
        d.name.includes("B.Sc.") ||
        d.name.includes("M.Sc.") ||
        d.slug.includes("science")
    );

    const sumPapers = (list: typeof depts) => list.reduce((acc, d) => acc + d.count, 0);

    return [
      {
        num: "01",
        key: "ug",
        title: "Undergraduate (UG)",
        count: ugDepts.length,
        list: "BA · B.Sc. · B.Com · Int. B.Ed. (8 Semesters)",
        path: "/questions",
        tag: `${ugDepts.length} Depts · ${sumPapers(ugDepts)} Papers`,
      },
      {
        num: "02",
        key: "pg",
        title: "Postgraduate (PG)",
        count: pgDepts.length,
        list: "MA · M.Sc. · M.Com · MSW (4 Semesters)",
        path: "/questions",
        tag: `${pgDepts.length} Depts · ${sumPapers(pgDepts)} Papers`,
      },
      {
        num: "03",
        key: "sfc",
        title: "Self-Financing (SFC)",
        count: sfcDepts.length,
        list: "BCA · BBA · B.Sc. CS · MCA · MBA · PGDCA",
        path: "/questions",
        tag: `${sfcDepts.length} Depts · ${sumPapers(sfcDepts)} Papers`,
      },
      {
        num: "04",
        key: "science",
        title: "Science & Common",
        count: scienceDepts.length,
        list: "Physics · Chemistry · Botany · Zoology · Geology",
        path: "/questions",
        tag: `${scienceDepts.length} Depts · ${sumPapers(scienceDepts)} Papers`,
      },
    ];
  } catch (err) {
    console.warn("[archiveStatsService] Failed loading programme groups:", err);
    return [];
  }
}
