import { slugify } from "@/data/mock";
import type { Course } from "@/types";
import { store } from "./store";

const LATENCY = 150;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

export const getCourses = (collegeId?: string): Promise<Course[]> =>
  delay(
    store
      .get()
      .courses.filter((c) => !collegeId || !c.collegeId || c.collegeId === collegeId),
  );

export const getCourse = async (id: string): Promise<Course> => {
  const c = store.get().courses.find((x) => x.id === id);
  if (!c) throw new Error("Course not found");
  return delay(c);
};

export async function addCourse(code: string, name: string, semesters: number, collegeId = "mpc"): Promise<Course> {
  await delay(null, 100);
  const course: Course = {
    id: slugify(code),
    code: code.toUpperCase().trim(),
    name: name.trim(),
    semesters,
    collegeId,
  };
  store.update((db) => {
    db.courses = [...db.courses, course];
  });
  return course;
}

export async function updateCourseSemesters(id: string, semesters: number): Promise<void> {
  await delay(null, 100);
  store.update((db) => {
    db.courses = db.courses.map((c) => (c.id === id ? { ...c, semesters } : c));
  });
}

export async function deleteCourse(id: string): Promise<void> {
  await delay(null, 100);
  store.update((db) => {
    db.courses = db.courses.filter((c) => c.id !== id);
  });
}
