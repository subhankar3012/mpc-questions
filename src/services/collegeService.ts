import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { slugify } from "@/data/mock";
import type { College } from "@/types";
import { store } from "./store";

const LATENCY = 150;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

export const getColleges = async (): Promise<College[]> => {
  try {
    const { data, error } = await supabase
      .from("colleges")
      .select("id, name, short_name, slug, description, is_active")
      .eq("is_active", true)
      .order("name");

    if (!error && data && data.length > 0) {
      return data.map((c) => ({
        id: c.slug || c.id,
        code: c.short_name || "MPC",
        name: c.name,
        location: c.description || "Takhatpur, Baripada, Mayurbhanj",
      }));
    }
  } catch (err) {
    console.warn("[CollegeService] Fallback to local colleges:", err);
  }

  return delay([...store.get().colleges]);
};

export const getCollege = async (id: string): Promise<College> => {
  try {
    let query = supabase
      .from("colleges")
      .select("id, name, short_name, slug, description");

    const cleanId = sanitizeSlugOrCode(id);
    query = isUuid(id)
      ? query.eq("id", id)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    const { data, error } = await query.maybeSingle();

    if (!error && data) {
      return {
        id: data.slug || data.id,
        code: data.short_name || "MPC",
        name: data.name,
        location: data.description || "Takhatpur, Baripada, Mayurbhanj",
      };
    }
  } catch (err) {
    /* fallback to store */
  }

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
