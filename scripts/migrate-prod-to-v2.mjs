/**
 * MPC Questions v2 — Production-to-v2 Idempotent Backfill & Migration Script
 *
 * Defaults to `--dry-run` (read-only). Pass `--execute` explicitly to apply updates.
 * Never connects to production unless SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY
 * are explicitly supplied via environment variables or `.env.local`.
 *
 * Usage:
 *   node scripts/migrate-prod-to-v2.mjs            # Dry-run report only
 *   node scripts/migrate-prod-to-v2.mjs --execute  # Apply non-conflicting v2 backfills
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return out;
}

export function normalizeSubjectKey(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function slugifyText(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function buildStandardTitle({
  courseShortName,
  semester,
  subjectName,
  paperCode,
  examType,
  examYear,
}) {
  const parts = [
    courseShortName || "MPC",
    `Sem ${semester || 1}`,
    subjectName || "Question Paper",
    paperCode ? `(${paperCode})` : "",
    examType || "Regular",
    "Question Paper",
    String(examYear || new Date().getFullYear()),
  ].filter(Boolean);
  return `${parts.join(" ")} – MPC Autonomous College`;
}

export function buildStandardSlug({
  courseShortName,
  semester,
  subjectName,
  paperCode,
  examType,
  examYear,
}) {
  return slugifyText(
    [
      courseShortName || "mpc",
      `sem-${semester || 1}`,
      subjectName || "paper",
      paperCode || "",
      examType || "regular",
      String(examYear || new Date().getFullYear()),
    ]
      .filter(Boolean)
      .join("-")
  );
}

async function run() {
  const args = new Set(process.argv.slice(2));
  const execute = args.has("--execute");
  const modeLabel = execute ? "EXECUTE" : "DRY-RUN";

  const localEnv = loadEnvLocal();
  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    localEnv.VITE_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || localEnv.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    console.error(
      "[migrate-prod-to-v2] Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY."
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log(`=== MPC Questions v2 Migration (${modeLabel}) ===`);
  console.log(`Target URL: ${supabaseUrl}`);

  const [{ data: departments, error: deptErr }, { data: semesters, error: semErr }] =
    await Promise.all([
      supabase.from("departments").select("id, short_name, name, slug, program_level"),
      supabase.from("semesters").select("id, department_id, semester_number"),
    ]);

  if (deptErr) throw deptErr;
  if (semErr) throw semErr;

  const deptMap = new Map((departments || []).map((d) => [d.id, d]));
  const semesterMap = new Map(
    (semesters || []).map((s) => [`${s.department_id}:${s.semester_number}`, s.id])
  );

  const { data: papers, error: papersErr } = await supabase
    .from("question_papers")
    .select(
      "id, department_id, semester, semester_id, subject_name, subject_normalized, paper_code, exam_type, exam_year, title, slug, status"
    )
    .order("created_at", { ascending: true });

  if (papersErr) throw papersErr;

  const seenFingerprints = new Map();
  const usedSlugs = new Set(
    (papers || []).map((p) => p.slug).filter(Boolean)
  );
  const paperUpdates = [];
  const conflicts = [];

  for (const row of papers || []) {
    const dept = deptMap.get(row.department_id);
    const deptShort = dept?.short_name || dept?.name || "MPC";
    const semNum = Number(row.semester) || 1;
    const examYear = Number(row.exam_year) || new Date().getFullYear();
    const examType = row.exam_type || "Semester";
    const subjectName = row.subject_name || "Question Paper";
    const subjectNorm =
      row.subject_normalized || normalizeSubjectKey(subjectName);
    const resolvedSemesterId =
      row.semester_id || semesterMap.get(`${row.department_id}:${semNum}`) || null;

    const fingerprint = `${row.department_id}:${semNum}:${subjectNorm}:${examType.toLowerCase()}:${examYear}`;
    if (seenFingerprints.has(fingerprint)) {
      conflicts.push({
        duplicateId: row.id,
        canonicalId: seenFingerprints.get(fingerprint),
        fingerprint,
        subjectName,
      });
      continue;
    }
    seenFingerprints.set(fingerprint, row.id);

    const nextTitle =
      row.title ||
      buildStandardTitle({
        courseShortName: deptShort,
        semester: semNum,
        subjectName,
        paperCode: row.paper_code,
        examType,
        examYear,
      });

    let nextSlug = row.slug;
    if (!nextSlug) {
      const baseSlug = buildStandardSlug({
        courseShortName: deptShort,
        semester: semNum,
        subjectName,
        paperCode: row.paper_code,
        examType,
        examYear,
      });
      nextSlug = usedSlugs.has(baseSlug)
        ? `${baseSlug}-${String(row.id).slice(0, 6)}`
        : baseSlug;
      usedSlugs.add(nextSlug);
    }

    const patch = {};
    if (row.subject_normalized !== subjectNorm) patch.subject_normalized = subjectNorm;
    if (row.semester_id !== resolvedSemesterId && resolvedSemesterId) {
      patch.semester_id = resolvedSemesterId;
    }
    if (row.exam_year !== examYear) patch.exam_year = examYear;
    if (row.title !== nextTitle) patch.title = nextTitle;
    if (row.slug !== nextSlug) patch.slug = nextSlug;

    if (Object.keys(patch).length > 0) {
      paperUpdates.push({ id: row.id, patch });
    }
  }

  const { data: syllabi, error: sylErr } = await supabase
    .from("syllabi")
    .select("id, department_id, title, regulation_year, slug")
    .order("created_at", { ascending: true });

  if (sylErr) throw sylErr;

  const syllabusSlugSet = new Set(
    (syllabi || []).map((s) => s.slug).filter(Boolean)
  );
  const syllabusUpdates = [];
  for (const s of syllabi || []) {
    if (!s.slug) {
      const base = slugifyText(`${s.title}-${s.regulation_year || ""}`);
      const nextSlug = syllabusSlugSet.has(base)
        ? `${base}-${String(s.id).slice(0, 6)}`
        : base;
      syllabusSlugSet.add(nextSlug);
      syllabusUpdates.push({ id: s.id, patch: { slug: nextSlug } });
    }
  }

  console.log(`Scanned question_papers: ${(papers || []).length}`);
  console.log(`Planned question_papers updates: ${paperUpdates.length}`);
  console.log(`Duplicate fingerprint conflicts skipped: ${conflicts.length}`);
  console.log(`Scanned syllabi: ${(syllabi || []).length}`);
  console.log(`Planned syllabi updates: ${syllabusUpdates.length}`);

  if (conflicts.length > 0) {
    console.log("Conflicts sample:", JSON.stringify(conflicts.slice(0, 5), null, 2));
  }

  if (!execute) {
    console.log("[DRY-RUN] No rows modified. Pass --execute to apply changes.");
    return;
  }

  let appliedPapers = 0;
  for (const item of paperUpdates) {
    const { error } = await supabase
      .from("question_papers")
      .update(item.patch)
      .eq("id", item.id);
    if (error) {
      console.error(`[ERROR] Failed updating paper ${item.id}:`, error.message);
    } else {
      appliedPapers++;
    }
  }

  let appliedSyllabi = 0;
  for (const item of syllabusUpdates) {
    const { error } = await supabase
      .from("syllabi")
      .update(item.patch)
      .eq("id", item.id);
    if (error) {
      console.error(`[ERROR] Failed updating syllabus ${item.id}:`, error.message);
    } else {
      appliedSyllabi++;
    }
  }

  console.log(
    `[EXECUTE] Applied ${appliedPapers}/${paperUpdates.length} paper updates and ${appliedSyllabi}/${syllabusUpdates.length} syllabus updates.`
  );
}

run().catch((err) => {
  console.error("[migrate-prod-to-v2] Fatal error:", err);
  process.exit(1);
});
