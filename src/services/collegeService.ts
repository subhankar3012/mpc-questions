import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { slugify } from "@/data/mock";
import { DEFAULT_PUBLIC_COLLEGE_SLUG } from "@/config/routes";
import type { College } from "@/types";
import { store } from "./store";

const LATENCY = 150;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

function mapCollegeRow(row: any): College {
  const shortName = row.short_name || "MPC";
  const desc = row.description || "Baripada, Mayurbhanj, Odisha";
  return {
    id: row.id,
    name: row.name,
    shortName: shortName,
    code: shortName,
    slug: row.slug || slugify(shortName),
    description: desc,
    location: desc,
    city: row.city || "Baripada",
    district: row.district || "Mayurbhanj",
    state: row.state || "Odisha",
    logoUrl: row.logo_url || null,
    bannerUrl: row.banner_url || null,
    website: row.website || null,
    isActive: row.is_active ?? true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Fetch all active colleges for selectors and directories
 */
export const getColleges = async (): Promise<College[]> => {
  try {
    const { data, error } = await supabase
      .from("colleges")
      .select("id, name, short_name, slug, description, city, district, state, logo_url, banner_url, website, is_active, created_at, updated_at")
      .eq("is_active", true)
      .order("name");

    if (!error && data && data.length > 0) {
      return data.map(mapCollegeRow);
    }
  } catch (err) {
    console.warn("[CollegeService] Fallback to local colleges:", err);
  }

  return delay(store.get().colleges.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.code,
    code: c.code,
    slug: c.id,
    description: c.location,
    location: c.location,
    isActive: true,
  })));
};

export const getActiveColleges = getColleges;

/**
 * Fetch a single college by UUID or slug
 */
export const getCollege = async (idOrSlug: string): Promise<College> => {
  if (!idOrSlug) {
    throw new Error("College identifier is required");
  }

  try {
    let query = supabase
      .from("colleges")
      .select("id, name, short_name, slug, description, city, district, state, logo_url, banner_url, website, is_active, created_at, updated_at");

    const cleanId = sanitizeSlugOrCode(idOrSlug);
    query = isUuid(idOrSlug)
      ? query.eq("id", idOrSlug)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    const { data, error } = await query.maybeSingle();

    if (!error && data) {
      return mapCollegeRow(data);
    }
  } catch (err) {
    /* fallback to store */
  }

  const c = store.get().colleges.find((x) => x.id === idOrSlug || x.code?.toLowerCase() === idOrSlug.toLowerCase());
  if (!c) throw new Error("College not found");
  return delay({
    id: c.id,
    name: c.name,
    shortName: c.code,
    code: c.code,
    slug: c.id,
    description: c.location,
    location: c.location,
    isActive: true,
  });
};

export const getCollegeById = async (id: string): Promise<College> => {
  return getCollege(id);
};

export const getCollegeBySlug = async (slug: string): Promise<College> => {
  return getCollege(slug);
};

/**
 * Resolve default public college (MPC Autonomous College) for read-only fallbacks
 */
export const getDefaultCollege = async (): Promise<College> => {
  return getCollege(DEFAULT_PUBLIC_COLLEGE_SLUG);
};

/**
 * Search colleges by keyword
 */
export async function searchColleges(queryStr: string): Promise<College[]> {
  const all = await getColleges();
  const q = queryStr.trim().toLowerCase();
  if (!q) return all;
  return all.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (c.shortName && c.shortName.toLowerCase().includes(q)) ||
      (c.location && c.location.toLowerCase().includes(q)) ||
      (c.city && c.city.toLowerCase().includes(q))
  );
}

export async function addCollege(code: string, name: string, location?: string): Promise<College> {
  await delay(null, 100);
  const college: College = {
    id: slugify(code),
    code: code.toUpperCase().trim(),
    shortName: code.toUpperCase().trim(),
    slug: slugify(code),
    name: name.trim(),
    location: location?.trim(),
    description: location?.trim(),
    isActive: true,
  };
  store.update((db) => {
    db.colleges = [...db.colleges, college];
  });
  return college;
}
