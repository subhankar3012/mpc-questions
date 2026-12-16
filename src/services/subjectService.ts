import type { Subject } from "@/types";
import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { getAllPaperTags, getPapersForCourse, createPaperTag } from "./paperTagService";
import { store } from "./store";

const LATENCY = 100;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

/**
 * Fetch subjects/papers for a course, optionally scoped to a specific semester
 */
export async function getSubjects(
  courseId?: string,
  semester?: number,
  collegeId?: string
): Promise<Subject[]> {
  try {
    if (courseId && semester) {
      let courseUuid = isUuid(courseId) ? courseId : "";
      if (!courseUuid) {
        const cleanSlug = sanitizeSlugOrCode(courseId);
        if (cleanSlug) {
          const { data: cRow } = await supabase
            .from("departments")
            .select("id")
            .or(`slug.ilike.${cleanSlug},short_name.ilike.${cleanSlug}`)
            .maybeSingle();
          if (cRow?.id) courseUuid = cRow.id;
        }
      }

      if (courseUuid) {
        const { data: qpRows } = await supabase
          .from("question_papers")
          .select("id, subject_name, subject_normalized, paper_code")
          .eq("department_id", courseUuid)
          .eq("semester", semester)
          .eq("status", "approved");

        if (qpRows && qpRows.length > 0) {
          const paperMap = new Map<string, Subject>();
          for (const row of qpRows) {
            const key = row.subject_normalized || row.id;
            if (!paperMap.has(key)) {
              paperMap.set(key, {
                id: row.id,
                courseId,
                semester,
                shortName: row.paper_code || row.subject_name,
                name: row.subject_name,
                collegeId: collegeId || "mpc",
              });
            }
          }

          // Also merge department subjects
          const tags = await getPapersForCourse(courseId);
          for (const t of tags) {
            const key = t.normalizedName || t.id;
            if (!paperMap.has(key)) {
              paperMap.set(key, {
                id: t.id,
                courseId,
                semester,
                shortName: t.shortTag || t.name,
                name: t.name,
                collegeId: collegeId || "mpc",
              });
            }
          }
          return Array.from(paperMap.values()).sort((a, b) => a.name.localeCompare(b.name));
        }
      }
    }

    const tags = courseId ? await getPapersForCourse(courseId) : await getAllPaperTags();
    if (tags && tags.length > 0) {
      return tags.map((t) => ({
        id: t.id,
        courseId: courseId || "",
        semester: semester || 1,
        shortName: t.shortTag || t.name,
        name: t.name,
        collegeId: collegeId || "mpc",
      }));
    }
  } catch (err) {
    console.warn("[SubjectService] Error loading authentic papers from database:", err);
  }

  return delay(
    store
      .get()
      .subjects.filter((s) => !courseId || s.courseId === courseId)
  );
}

export async function getSubject(id: string): Promise<Subject> {
  const tags = await getAllPaperTags();
  const found = tags.find((t) => t.id === id || t.slug === id);
  if (found) {
    return {
      id: found.id,
      courseId: "",
      semester: 1,
      name: found.name,
      shortName: found.shortTag || found.name,
      collegeId: "mpc",
    };
  }

  const s = store.get().subjects.find((x) => x.id === id);
  if (!s) throw new Error("Subject not found");
  return delay(s);
}

export async function addSubject(
  courseId: string,
  _semester: number,
  name: string,
  shortName: string,
  _collegeId = "mpc"
): Promise<Subject> {
  const tag = await createPaperTag({
    name,
    shortTag: shortName,
    courseId,
  });

  const subject: Subject = {
    id: tag.id,
    courseId,
    semester: 1,
    name: tag.name,
    shortName: tag.shortTag || tag.name,
    collegeId: "mpc",
  };

  store.update((db) => {
    db.subjects = [...db.subjects, subject];
  });

  return subject;
}

export async function deleteSubject(id: string): Promise<void> {
  await delay(null, 100);
  store.update((db) => {
    db.subjects = db.subjects.filter((s) => s.id !== id);
  });
}
