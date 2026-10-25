/**
 * MPC Questions - Documentation Service
 * Manages documentation sections, documents, blocks, and assets.
 */

import { supabase } from "@/lib/supabase";

export type DocStatus = "draft" | "published" | "archived";

export interface DocSection {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  sort_order: number;
  status: DocStatus;
  created_at?: string;
  updated_at?: string;
  docs?: DocSummary[];
}

export interface DocSummary {
  id: string;
  section_id: string;
  title: string;
  slug: string;
  description?: string | null;
  status: DocStatus;
  sort_order: number;
  published_at?: string | null;
  updated_at?: string;
}

export type CalloutType = "info" | "tip" | "warning" | "important";

export type DocBlock =
  | { type: "heading"; level: 2 | 3; text: string; id: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; listType: "bullet" | "ordered"; items: string[] }
  | { type: "checklist"; items: { text: string; checked: boolean }[] }
  | { type: "quote"; text: string; author?: string }
  | { type: "callout"; calloutType: CalloutType; title?: string; text: string }
  | { type: "image"; url: string; caption?: string; alt?: string; storageKey?: string }
  | { type: "divider" }
  | {
      type: "related";
      items: { title: string; description: string; path: string }[];
    };

export interface Doc {
  id: string;
  section_id: string;
  title: string;
  slug: string;
  description?: string | null;
  content: DocBlock[];
  status: DocStatus;
  sort_order: number;
  seo_title?: string | null;
  seo_description?: string | null;
  og_image_url?: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
  published_at?: string | null;
  section?: DocSection;
}

const WORKER_URL =
  (import.meta as any).env?.VITE_R2_WORKER_URL || "";

const UPLOAD_TOKEN = "";

/**
 * Client-side WebP image optimization for documentation assets.
 */
export async function convertDocImageToWebP(file: File, maxDimension = 1400): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          return reject(new Error("Canvas context initialization failed."));
        }
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob) resolve(blob);
            else reject(new Error("WebP conversion failed."));
          },
          "image/webp",
          0.85
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads documentation illustration/image to Cloudflare R2 under docs/{docId}/
 */
export async function uploadDocImageToR2(
  docId: string,
  file: File
): Promise<{ publicUrl: string; storageKey: string }> {
  const safeId = docId.replace(/[^a-zA-Z0-9_-]/g, "");
  const webpBlob = await convertDocImageToWebP(file);
  const timestamp = Date.now();
  const storageKey = `docs/${safeId}/image-${timestamp}.webp`;

  const response = await fetch(`${WORKER_URL}/upload`, {
    method: "POST",
    headers: {
      "Content-Type": "image/webp",
      "X-Paper-Id": safeId,
      "X-Storage-Key": storageKey,
      "X-Upload-Token": UPLOAD_TOKEN,
    },
    body: webpBlob,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Docs image upload failed (${response.status}): ${errorText}`);
  }

  const result = await response.json();
  return {
    publicUrl: result.publicUrl,
    storageKey: result.storageKey || storageKey,
  };
}

import {
  DOC_CONTENT_ENHANCEMENTS,
  DOC_SLUG_REDIRECTS,
  STATIC_DOC_SECTIONS,
} from "./docContentData";

export { DOC_CONTENT_ENHANCEMENTS, DOC_SLUG_REDIRECTS, STATIC_DOC_SECTIONS };

// ==========================================
// PUBLIC QUERIES
// ==========================================

/**
 * Public Query: Fetches all published sections and published docs for directory & navigation.
 * Uses robust static fallback if Supabase returns empty or errors.
 */
export async function getPublicDocSectionsWithDocs(): Promise<DocSection[]> {
  try {
    const { data: dbSections, error: secErr } = await supabase
      .from("doc_sections")
      .select("id, title, slug, description, sort_order, status")
      .eq("status", "published")
      .order("sort_order", { ascending: true });

    const { data: dbDocs, error: docErr } = await supabase
      .from("docs")
      .select("id, section_id, title, slug, description, status, sort_order, published_at, updated_at")
      .eq("status", "published")
      .order("sort_order", { ascending: true });

    if (secErr || !dbSections || dbSections.length === 0) {
      console.warn("[DocService] getPublicDocSectionsWithDocs using fallback:", secErr);
      return STATIC_DOC_SECTIONS;
    }

    const dbDocsBySectionId: Record<string, DocSummary[]> = {};
    if (dbDocs) {
      for (const d of dbDocs) {
        if (!dbDocsBySectionId[d.section_id]) dbDocsBySectionId[d.section_id] = [];
        dbDocsBySectionId[d.section_id].push(d as DocSummary);
      }
    }

    // Merge static sections & DB sections so static sections and docs are never lost
    const mergedSectionsMap = new Map<string, DocSection>();

    // 1. Initialize with all STATIC_DOC_SECTIONS
    for (const staticSec of STATIC_DOC_SECTIONS) {
      mergedSectionsMap.set(staticSec.slug, {
        ...staticSec,
        docs: [...(staticSec.docs || [])],
      });
    }

    // 2. Merge DB sections on top
    for (const dbSec of dbSections) {
      const existing = mergedSectionsMap.get(dbSec.slug);
      const dbDocsForSec = dbDocsBySectionId[dbSec.id] || [];

      if (existing) {
        const docMap = new Map<string, DocSummary>();
        for (const sd of existing.docs || []) {
          docMap.set(sd.slug, sd);
        }
        for (const dd of dbDocsForSec) {
          docMap.set(dd.slug, dd);
        }
        mergedSectionsMap.set(dbSec.slug, {
          ...existing,
          ...dbSec,
          id: dbSec.id || existing.id,
          docs: Array.from(docMap.values()).sort((a, b) => a.sort_order - b.sort_order),
        });
      } else {
        mergedSectionsMap.set(dbSec.slug, {
          ...dbSec,
          docs: dbDocsForSec,
        });
      }
    }

    return Array.from(mergedSectionsMap.values()).sort((a, b) => a.sort_order - b.sort_order);
  } catch (err) {
    console.warn("[DocService] getPublicDocSectionsWithDocs exception, using fallback:", err);
    return STATIC_DOC_SECTIONS;
  }
}

/**
 * Public Query: Fetches a single published document by section slug and doc slug,
 * including its parent section, and adjacent previous/next documents.
 * Gracefully falls back to static verified content if Supabase is offline.
 */
export async function getPublicDocBySlug(
  sectionSlug: string,
  docSlug: string
): Promise<{
  doc: Doc | null;
  section: DocSection | null;
  prevDoc: DocSummary | null;
  nextDoc: DocSummary | null;
  allSections: DocSection[];
}> {
  // Apply legacy, section, and topic shortcut redirects
  const redirectKey = docSlug ? `${sectionSlug}/${docSlug}` : sectionSlug;
  if (DOC_SLUG_REDIRECTS[redirectKey]) {
    const target = DOC_SLUG_REDIRECTS[redirectKey];
    sectionSlug = target.sectionSlug;
    docSlug = target.docSlug;
  } else if (!docSlug && DOC_SLUG_REDIRECTS[sectionSlug]) {
    const target = DOC_SLUG_REDIRECTS[sectionSlug];
    sectionSlug = target.sectionSlug;
    docSlug = target.docSlug;
  }

  const allSections = await getPublicDocSectionsWithDocs();
  let currentSection = allSections.find((s) => s.slug === sectionSlug) || null;

  if (!currentSection) {
    currentSection = STATIC_DOC_SECTIONS.find((s) => s.slug === sectionSlug) || null;
  }

  if (!currentSection) {
    return { doc: null, section: null, prevDoc: null, nextDoc: null, allSections };
  }

  let docData: any = null;
  try {
    const { data, error } = await supabase
      .from("docs")
      .select("*")
      .eq("section_id", currentSection.id)
      .eq("slug", docSlug)
      .eq("status", "published")
      .maybeSingle();

    if (!error && data) {
      docData = data;
    }
  } catch (err) {
    console.warn("[DocService] getPublicDocBySlug Supabase query error:", err);
  }

  // Fallback to static catalog if Supabase didn't return the row
  if (!docData) {
    const fallbackSummary = currentSection.docs?.find((d) => d.slug === docSlug);
    if (fallbackSummary || DOC_CONTENT_ENHANCEMENTS[docSlug]) {
      docData = {
        id: fallbackSummary?.id || `static-${docSlug}`,
        section_id: currentSection.id,
        title: fallbackSummary?.title || docSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        slug: docSlug,
        description: fallbackSummary?.description || "",
        content: DOC_CONTENT_ENHANCEMENTS[docSlug] || [],
        status: "published",
        sort_order: fallbackSummary?.sort_order || 1,
        updated_at: fallbackSummary?.updated_at || new Date().toISOString(),
      };
    }
  }

  // If docData was returned by DB without content or with empty array, fallback to enhancements
  if (docData && (!docData.content || (Array.isArray(docData.content) && docData.content.length === 0))) {
    if (DOC_CONTENT_ENHANCEMENTS[docSlug]) {
      docData.content = DOC_CONTENT_ENHANCEMENTS[docSlug];
    }
  }

  if (!docData) {
    return { doc: null, section: currentSection, prevDoc: null, nextDoc: null, allSections };
  }

  // Calculate global previous and next documents based on section and doc order
  const flattenedDocs: { doc: DocSummary; sectionSlug: string }[] = [];
  for (const s of allSections) {
    if (s.docs && s.docs.length > 0) {
      for (const d of s.docs) {
        flattenedDocs.push({ doc: d, sectionSlug: s.slug });
      }
    }
  }

  const currentIndex = flattenedDocs.findIndex(
    (item) => item.sectionSlug === sectionSlug && item.doc.slug === docSlug
  );

  const prevDoc = currentIndex > 0 ? flattenedDocs[currentIndex - 1].doc : null;
  const nextDoc =
    currentIndex >= 0 && currentIndex < flattenedDocs.length - 1
      ? flattenedDocs[currentIndex + 1].doc
      : null;

  // Use enhanced content if available for up-to-date guidance and link accuracy
  const activeContent =
    DOC_CONTENT_ENHANCEMENTS[docData.slug] ||
    (Array.isArray(docData.content) ? docData.content : []);

  return {
    doc: {
      ...docData,
      content: activeContent,
      section: currentSection,
    } as Doc,
    section: currentSection,
    prevDoc,
    nextDoc,
    allSections,
  };
}

/**
 * Public Query: Searches published docs by title, description, or content text.
 */
export async function searchPublicDocs(query: string): Promise<
  {
    doc: DocSummary;
    section: DocSection;
    snippet: string;
  }[]
> {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  const allSections = await getPublicDocSectionsWithDocs();
  const docMap: Record<string, DocSection> = {};
  const allDocSummaries: DocSummary[] = [];

  for (const s of allSections) {
    if (s.docs) {
      for (const d of s.docs) {
        docMap[d.id] = s;
        allDocSummaries.push(d);
      }
    }
  }

  const results: { doc: DocSummary; section: DocSection; snippet: string }[] = [];

  for (const d of allDocSummaries) {
    const section = docMap[d.id];
    if (!section) continue;

    const titleMatch = d.title.toLowerCase().includes(trimmed);
    const descMatch = (d.description || "").toLowerCase().includes(trimmed);

    let contentMatch = false;
    let snippet = d.description || "";

    const activeContent =
      DOC_CONTENT_ENHANCEMENTS[d.slug] || [];

    if (Array.isArray(activeContent)) {
      for (const block of activeContent) {
        let blockText = "";
        if (block.type === "paragraph" || block.type === "heading" || block.type === "quote") {
          blockText = block.text || "";
        } else if (block.type === "callout") {
          blockText = `${block.title || ""} ${block.text || ""}`;
        } else if (block.type === "list" && Array.isArray(block.items)) {
          blockText = block.items.join(" ");
        }

        const cleanText = blockText.replace(/<[^>]*>?/gm, "");
        if (cleanText.toLowerCase().includes(trimmed)) {
          contentMatch = true;
          // Extract snippet around match
          const idx = cleanText.toLowerCase().indexOf(trimmed);
          const start = Math.max(0, idx - 40);
          const end = Math.min(cleanText.length, idx + trimmed.length + 60);
          snippet = `...${cleanText.substring(start, end)}...`;
          break;
        }
      }
    }

    if (titleMatch || descMatch || contentMatch) {
      results.push({
        doc: d,
        section,
        snippet,
      });
    }
  }

  return results;
}

// ==========================================
// ADMIN MUTATIONS & QUERIES
// ==========================================

/**
 * Admin: Get all sections (including draft and archived) with their documents.
 */
export async function getAllAdminDocSections(): Promise<DocSection[]> {
  const { data: sections, error: secErr } = await supabase
    .from("doc_sections")
    .select("*")
    .order("sort_order", { ascending: true });

  if (secErr || !sections) {
    throw new Error(secErr?.message || "Failed to load sections.");
  }

  const { data: docs, error: docErr } = await supabase
    .from("docs")
    .select("id, section_id, title, slug, description, status, sort_order, published_at, updated_at")
    .order("sort_order", { ascending: true });

  if (docErr || !docs) {
    throw new Error(docErr?.message || "Failed to load docs.");
  }

  const docsBySection: Record<string, DocSummary[]> = {};
  for (const d of docs) {
    if (!docsBySection[d.section_id]) docsBySection[d.section_id] = [];
    docsBySection[d.section_id].push(d as DocSummary);
  }

  return sections.map((s) => ({
    ...s,
    docs: docsBySection[s.id] || [],
  }));
}

/**
 * Admin: Create section.
 */
export async function createDocSection(data: {
  title: string;
  slug: string;
  description?: string;
  sort_order?: number;
  status?: DocStatus;
}): Promise<DocSection> {
  const { data: newSec, error } = await supabase
    .from("doc_sections")
    .insert([
      {
        title: data.title.trim(),
        slug: data.slug.trim().toLowerCase(),
        description: data.description?.trim() || null,
        sort_order: data.sort_order ?? 0,
        status: data.status || "published",
      },
    ])
    .select("*")
    .single();

  if (error || !newSec) {
    throw new Error(error?.message || "Failed to create section.");
  }

  return newSec as DocSection;
}

/**
 * Admin: Update section.
 */
export async function updateDocSection(
  sectionId: string,
  patch: Partial<Omit<DocSection, "id" | "created_at">>
): Promise<DocSection> {
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.title !== undefined) payload.title = patch.title.trim();
  if (patch.slug !== undefined) payload.slug = patch.slug.trim().toLowerCase();
  if (patch.description !== undefined) payload.description = patch.description?.trim() || null;
  if (patch.sort_order !== undefined) payload.sort_order = patch.sort_order;
  if (patch.status !== undefined) payload.status = patch.status;

  const { data: updated, error } = await supabase
    .from("doc_sections")
    .update(payload)
    .eq("id", sectionId)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(error?.message || "Failed to update section.");
  }

  return updated as DocSection;
}

/**
 * Admin: Delete section (cascades to docs).
 */
export async function deleteDocSection(sectionId: string): Promise<void> {
  const { error } = await supabase.from("doc_sections").delete().eq("id", sectionId);
  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Admin: Reorder sections.
 */
export async function reorderDocSections(sectionIds: string[]): Promise<void> {
  for (let i = 0; i < sectionIds.length; i++) {
    await supabase
      .from("doc_sections")
      .update({ sort_order: i + 1, updated_at: new Date().toISOString() })
      .eq("id", sectionIds[i]);
  }
}

/**
 * Admin: Get doc by ID (includes content and section).
 */
export async function getAdminDocById(docId: string): Promise<Doc> {
  const { data, error } = await supabase
    .from("docs")
    .select("*, section:doc_sections(*)")
    .eq("id", docId)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Document not found.");
  }

  return {
    ...data,
    content: Array.isArray(data.content) ? data.content : [],
  } as Doc;
}

/**
 * Admin: Create document.
 */
export async function createDoc(data: {
  section_id: string;
  title: string;
  slug: string;
  description?: string;
  content: DocBlock[];
  status?: DocStatus;
  sort_order?: number;
  seo_title?: string;
  seo_description?: string;
  og_image_url?: string;
}): Promise<Doc> {
  const { data: user } = await supabase.auth.getUser();

  const payload: Record<string, any> = {
    section_id: data.section_id,
    title: data.title.trim(),
    slug: data.slug.trim().toLowerCase(),
    description: data.description?.trim() || null,
    content: data.content,
    status: data.status || "published",
    sort_order: data.sort_order ?? 0,
    seo_title: data.seo_title?.trim() || `${data.title.trim()} | MPC Questions Docs`,
    seo_description: data.seo_description?.trim() || data.description?.trim() || null,
    og_image_url: data.og_image_url?.trim() || null,
    created_by: user.user?.id || null,
    published_at: data.status === "published" ? new Date().toISOString() : null,
  };

  const { data: created, error } = await supabase
    .from("docs")
    .insert([payload])
    .select("*, section:doc_sections(*)")
    .single();

  if (error || !created) {
    throw new Error(error?.message || "Failed to create document.");
  }

  return created as Doc;
}

/**
 * Admin: Update document.
 */
export async function updateDoc(
  docId: string,
  patch: Partial<Omit<Doc, "id" | "created_at">>
): Promise<Doc> {
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.section_id !== undefined) payload.section_id = patch.section_id;
  if (patch.title !== undefined) payload.title = patch.title.trim();
  if (patch.slug !== undefined) payload.slug = patch.slug.trim().toLowerCase();
  if (patch.description !== undefined) payload.description = patch.description?.trim() || null;
  if (patch.content !== undefined) payload.content = patch.content;
  if (patch.sort_order !== undefined) payload.sort_order = patch.sort_order;
  if (patch.seo_title !== undefined) payload.seo_title = patch.seo_title?.trim() || null;
  if (patch.seo_description !== undefined) payload.seo_description = patch.seo_description?.trim() || null;
  if (patch.og_image_url !== undefined) payload.og_image_url = patch.og_image_url?.trim() || null;

  if (patch.status !== undefined) {
    payload.status = patch.status;
    if (patch.status === "published") {
      payload.published_at = new Date().toISOString();
    }
  }

  const { data: updated, error } = await supabase
    .from("docs")
    .update(payload)
    .eq("id", docId)
    .select("*, section:doc_sections(*)")
    .single();

  if (error || !updated) {
    throw new Error(error?.message || "Failed to update document.");
  }

  return updated as Doc;
}

/**
 * Admin: Delete document.
 */
export async function deleteDoc(docId: string): Promise<void> {
  const { error } = await supabase.from("docs").delete().eq("id", docId);
  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Admin: Reorder docs within a section.
 */
export async function reorderDocsInSection(sectionId: string, docIds: string[]): Promise<void> {
  for (let i = 0; i < docIds.length; i++) {
    await supabase
      .from("docs")
      .update({ sort_order: i + 1, updated_at: new Date().toISOString() })
      .eq("id", docIds[i])
      .eq("section_id", sectionId);
  }
}

/**
 * Admin: Move document to another section.
 */
export async function moveDocToSection(
  docId: string,
  targetSectionId: string,
  newSortOrder = 0
): Promise<void> {
  const { error } = await supabase
    .from("docs")
    .update({
      section_id: targetSectionId,
      sort_order: newSortOrder,
      updated_at: new Date().toISOString(),
    })
    .eq("id", docId);

  if (error) {
    throw new Error(error.message);
  }
}
