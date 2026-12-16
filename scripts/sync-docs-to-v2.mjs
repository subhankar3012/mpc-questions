#!/usr/bin/env node
/**
 * Syncs v2 documentation sections and articles from `src/services/docContentData.ts`
 * into Supabase `public.doc_sections` and `public.docs` (idempotent upsert).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].trim();
    }
  }
}

loadEnvFile(path.join(ROOT, ".env"));
loadEnvFile(path.join(ROOT, ".env.local"));

const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || "https://wkrdiyrtylwyhuhumcik.supabase.co").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SERVICE_KEY) {
  console.error("Missing SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}

async function sbFetch(relPath, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${relPath}`, {
    ...options,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase ${options.method || "GET"} ${relPath} failed (${res.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function main() {
  const tsSource = fs.readFileSync(path.join(ROOT, "src/services/docContentData.ts"), "utf8");
  const { code } = await transform(tsSource, { loader: "ts", format: "esm" });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`);

  const sections = mod.STATIC_DOC_SECTIONS;
  const contentMap = mod.DOC_CONTENT_ENHANCEMENTS;
  const nowIso = new Date().toISOString();

  // 1. Upsert all 7 v2 doc_sections
  const sectionPayloads = sections.map((s) => ({
    id: s.id,
    title: s.title,
    slug: s.slug,
    description: s.description || null,
    sort_order: s.sort_order,
    status: "published",
    updated_at: nowIso,
  }));

  await sbFetch("doc_sections?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(sectionPayloads),
  });

  // 2. Upsert all v2 docs with rich v2 blocks
  const docPayloads = [];
  for (const sec of sections) {
    for (const d of sec.docs || []) {
      const blocks = contentMap[d.slug] || [];
      docPayloads.push({
        id: d.id,
        section_id: sec.id,
        title: d.title,
        slug: d.slug,
        description: d.description || null,
        content: blocks,
        status: "published",
        sort_order: d.sort_order,
        seo_title: `${d.title} | MPC Questions`.slice(0, 65),
        seo_description: d.description || null,
        published_at: d.updated_at || nowIso,
        updated_at: nowIso,
      });
    }
  }

  await sbFetch("docs?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(docPayloads),
  });

  // 3. Remove obsolete legacy multi-college doc sections/docs if present
  const activeSectionIds = new Set(sections.map((s) => s.id));
  const activeDocIds = new Set(docPayloads.map((d) => d.id));
  const existingDocs = await sbFetch("docs?select=id,slug");
  const staleDocIds = (existingDocs || []).filter((d) => !activeDocIds.has(d.id)).map((d) => d.id);
  for (const staleId of staleDocIds) {
    await sbFetch(`docs?id=eq.${staleId}`, { method: "DELETE" });
  }
  const existingSecs = await sbFetch("doc_sections?select=id,slug");
  const staleSecIds = (existingSecs || []).filter((s) => !activeSectionIds.has(s.id)).map((s) => s.id);
  for (const staleId of staleSecIds) {
    await sbFetch(`doc_sections?id=eq.${staleId}`, { method: "DELETE" });
  }

  console.log(
    `Synced ${sectionPayloads.length} sections and ${docPayloads.length} docs to Supabase (removed ${staleDocIds.length} stale docs, ${staleSecIds.length} stale sections).`
  );
}

main().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});
