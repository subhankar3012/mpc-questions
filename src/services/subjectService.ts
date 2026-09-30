import { slugify } from "@/data/mock";
import type { Subject } from "@/types";
import { store } from "./store";

const LATENCY = 150;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

export const getSubjects = (courseId?: string, semester?: number, collegeId?: string): Promise<Subject[]> =>
  delay(
    store
      .get()
      .subjects.filter(
        (s) =>
          (!courseId || s.courseId === courseId) &&
          (!semester || s.semester === semester) &&
          (!collegeId || !s.collegeId || s.collegeId === collegeId),
      ),
  );

export const getSubject = async (id: string): Promise<Subject> => {
  const s = store.get().subjects.find((x) => x.id === id);
  if (!s) throw new Error("Subject not found");
  return delay(s);
};

export async function addSubject(
  courseId: string,
  semester: number,
  name: string,
  shortName: string,
  collegeId = "mpc",
): Promise<Subject> {
  await delay(null, 100);
  const subject: Subject = {
    id: `${courseId}-${slugify(shortName || name)}`,
    courseId,
    semester,
    name: name.trim(),
    shortName: (shortName || name).trim(),
    collegeId,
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
