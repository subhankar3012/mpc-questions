#!/usr/bin/env node
/**
 * Build-time snapshot generator for Home.tsx (`src/data/initialHomePapers.ts`).
 * Fetches the latest 6 approved question papers from Supabase (read-only anon query)
 * so Home.tsx hydrates synchronously on first render with 0ms delay and 0 CLS.
 * Falls back safely to existing src/data/initialHomePapers.ts if offline.
 */
import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (dns && typeof dns.setDefaultResultOrder === "function") {
  dns.setDefaultResultOrder("ipv4first");
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const OUT_FILE = path.resolve(ROOT_DIR, "src", "data", "initialHomePapers.ts");

const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || "https://wkrdiyrtylwyhuhumcik.supabase.co").replace(/\/+$/, "");
const ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg";
const R2_BASE = (process.env.VITE_R2_PUBLIC_BASE || "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev").replace(/\/+$/, "");

async function main() {
  try {
    const endpoint =
      `${SUPABASE_URL}/rest/v1/question_papers` +
      `?select=id,slug,title,subject_name,paper_code,exam_year,exam_type,semester,department_id,departments(name,short_name),paper_images(page_number,storage_key)` +
      `&status=eq.approved&order=approved_at.desc.nullslast,created_at.desc&limit=6`;

    const res = await fetch(endpoint, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }

    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error("Empty question_papers response");
    }

    const mapped = rows.map((r) => {
      const dept = Array.isArray(r.departments) ? r.departments[0] : r.departments;
      const imgs = Array.isArray(r.paper_images)
        ? [...r.paper_images].sort((a, b) => (a.page_number || 0) - (b.page_number || 0))
        : [];
      const firstKey = imgs[0]?.storage_key || "";
      const thumbnailUrl = firstKey ? `${R2_BASE}/${String(firstKey).replace(/^\/+/, "")}` : "";
      const courseShort = dept?.short_name || "MPC";
      return {
        id: String(r.id),
        slug: String(r.slug || r.id),
        title: String(r.title || r.subject_name || "Question Paper"),
        paperName: String(r.subject_name || r.title || "Question Paper"),
        subject: String(r.subject_name || r.title || "Question Paper"),
        paperCode: r.paper_code ? String(r.paper_code) : undefined,
        year: Number(r.exam_year) || new Date().getFullYear(),
        examType: String(r.exam_type || "Semester"),
        semester: Number(r.semester) || 1,
        course: courseShort,
        departmentName: String(dept?.name || courseShort),
        thumbnailUrl,
      };
    });

    const content = `// Auto-generated at build time by scripts/prebuild-home-papers.mjs
// Safe fallback snapshot for synchronous first-render hydration in Home.tsx

export interface InitialHomePaper {
  id: string;
  slug: string;
  title: string;
  paperName: string;
  subject: string;
  paperCode?: string;
  year: number;
  examType: string;
  semester: number;
  course: string;
  departmentName: string;
  thumbnailUrl: string;
}

export const initialHomePapers: InitialHomePaper[] = ${JSON.stringify(mapped, null, 2)};
`;

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, content, "utf8");
    console.log(`[prebuild-home-papers] Wrote ${mapped.length} latest papers to src/data/initialHomePapers.ts`);
  } catch (err) {
    if (fs.existsSync(OUT_FILE)) {
      console.warn(`[prebuild-home-papers] Live fetch skipped (${err?.message || err}); keeping existing src/data/initialHomePapers.ts`);
      return;
    }
    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(
      OUT_FILE,
      `export interface InitialHomePaper { id: string; slug: string; title: string; paperName: string; subject: string; paperCode?: string; year: number; examType: string; semester: number; course: string; departmentName: string; thumbnailUrl: string; }\nexport const initialHomePapers: InitialHomePaper[] = [];\n`,
      "utf8"
    );
    console.warn(`[prebuild-home-papers] Offline fallback empty module written.`);
  }
}

main();
