import { slugify } from "@/data/mock";
import type { College } from "@/types";
import { store } from "./store";

const LATENCY = 150;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

export const getColleges = (): Promise<College[]> =>
  delay([...store.get().colleges]);

export const getCollege = async (id: string): Promise<College> => {
  const c = store.get().colleges.find((x) => x.id === id);
  if (!c) throw new Error("College not found");
  return delay(c);
};

export async function addCollege(code: string, name: string, location?: string): Promise<College> {
  await delay(null, 100);
  const college: College = {
    id: slugify(code),
    code: code.toUpperCase().trim(),
    name: name.trim(),
    location: location?.trim(),
  };
  store.update((db) => {
    db.colleges = [...db.colleges, college];
  });
  return college;
}

export async function deleteCollege(id: string): Promise<void> {
  await delay(null, 100);
  store.update((db) => {
    db.colleges = db.colleges.filter((c) => c.id !== id);
  });
}
