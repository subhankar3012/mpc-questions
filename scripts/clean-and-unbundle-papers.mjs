/**
 * MPC Questions v2: Non-Destructive Syllabus-Grounded Scan, Unbundling & Page Re-Ordering Pipeline
 *
 * Usage:
 *   node scripts/clean-and-unbundle-papers.mjs --dry-run
 *   node scripts/clean-and-unbundle-papers.mjs --execute
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MODE = process.argv.includes("--execute") ? "execute" : "dry-run";
const SKIP_VISION = process.argv.includes("--skip-vision");
const CACHE_PATH = path.resolve("scripts/.cache-paper-scan.json");
const R2_PUBLIC_BASE = "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";

function loadEnvFiles() {
  const env = { ...process.env };
  const files = [".env", ".env.local", ".env.prod.backup.local", "cloudflare-worker/.dev.vars"];
  for (const rel of files) {
    const abs = path.resolve(rel);
    if (!fs.existsSync(abs)) continue;
    const lines = fs.readFileSync(abs, "utf8").split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const k = line.slice(0, eq).trim();
      let v = line.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (v && !env[k]) env[k] = v;
    }
  }
  return env;
}

const ENV = loadEnvFiles();
const SUPABASE_URL = ENV.VITE_SUPABASE_URL || ENV.SUPABASE_URL;
const SUPABASE_ANON_KEY = ENV.VITE_SUPABASE_ANON_KEY || ENV.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_KEY = ENV.SUPABASE_SERVICE_ROLE_KEY || ENV.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || (!SUPABASE_SERVICE_KEY && !SUPABASE_ANON_KEY)) {
  console.error("[clean-unbundle] Missing VITE_SUPABASE_URL or Supabase key in env files.");
  process.exit(1);
}

let supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY || SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function loadCache() {
  try {
    if (fs.existsSync(CACHE_PATH)) {
      return JSON.parse(fs.readFileSync(CACHE_PATH, "utf8"));
    }
  } catch {
    /* ignore */
  }
  return {};
}

function saveCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), "utf8");
}

function normalizeKey(input) {
  return String(input || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function slugifyText(input) {
  return String(input || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function romanToInt(str) {
  const map = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
  return map[String(str || "").toUpperCase().trim()] || null;
}

function isSuspiciousTitle(subjectName, paperCode) {
  const s = String(subjectName || "").trim();
  if (!s || s.length < 4) return true;
  if (/^(mid|mid\s*sem(ester)?|regular|back|semester|paper|question|test|unknown|untitled|img|screenshot|whatsapp|qwqqw)/i.test(s)) {
    return true;
  }
  if (/^(us-1|um-1|mid|sem)$/i.test(String(paperCode || "").trim())) return true;
  if (/and\s+sec$/i.test(s)) return true;
  return false;
}

const VISION_PROMPT = `You are an expert academic archivist for MPC Autonomous College, Baripada.
Inspect this question paper page image carefully and return ONLY a single valid JSON object (no markdown fences) with these exact keys:
{
  "has_top_exam_header": boolean, // true ONLY if the top of this page has an official college exam header / paper code / exam title / Full Marks / Time block (i.e. Page 1 of a paper)
  "is_continuation_page": boolean, // true if this is Page 2+ continuing questions (e.g. Group-B, Part-II, Q.3, Q.4, [P.T.O./Cont...]) without a new top exam header
  "detected_page_number": number|null, // printed page number if visible (e.g. 1, 2, 3, 4), else null
  "first_question_number": number|null, // first question number visible on this page (e.g. 1, 2, 3), else null
  "has_cont_marker": boolean, // true if "[Cont..." or "P.T.O." appears at the bottom
  "paper_code": string|null, // exact paper code printed at top e.g. "UM-II-Zool-C-1.3(Maj)", "US-I-PHY-C-1.1", "MCA-102", "VAC-101", "AEC-II"
  "subject_name": string|null, // clean subject / paper title (not "Mid Semester" or raw filename)
  "department_hint": string|null, // e.g. "B.Sc. Zoology", "B.Sc. Chemistry", "BA Hindi", "MCA", "BCA", "B.Sc. Common"
  "level_hint": "UG"|"PG"|null,
  "semester_hint": number|null, // 1..8 integer
  "exam_type_hint": "Semester"|"Mid Semester"|"Practical"|null, // Mid-Sem/Internal -> "Mid Semester", End-Sem/Regular/Back -> "Semester", Lab -> "Practical"
  "exam_year_hint": number|null, // 4-digit year e.g. 2024, 2025, 2026
  "ocr_excerpt": string // concise plain-text transcription of the main questions visible on this page (max 600 chars)
}`;

async function fetchImageBase64(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const ct = res.headers.get("content-type") || "image/webp";
  return { base64: buf.toString("base64"), mimeType: ct.split(";")[0] };
}

function parseJsonResponse(text) {
  const cleaned = String(text || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON object in Vision response");
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function callVisionGemini(base64, mimeType) {
  const key = ENV.GEMINI_API_KEY;
  if (!key) throw new Error("No GEMINI_API_KEY");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(key)}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: VISION_PROMPT },
              { inline_data: { mime_type: mimeType, data: base64 } },
            ],
          },
        ],
        generationConfig: { temperature: 0.1, maxOutputTokens: 900 },
      }),
    });
    if (res.status === 429 || res.status === 503) {
      const waitMs = 3000 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return parseJsonResponse(txt);
  }
  throw new Error("Gemini rate limit exceeded after retries");
}

async function callVisionOpenRouter(base64, mimeType) {
  const key = ENV.OPENROUTER_API_KEY;
  if (!key) throw new Error("No OPENROUTER_API_KEY");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      temperature: 0.1,
      max_tokens: 900,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: VISION_PROMPT },
            { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return parseJsonResponse(data?.choices?.[0]?.message?.content || "");
}

async function callVisionGroq(base64, mimeType) {
  const key = ENV.GROQ_API_KEY;
  if (!key) throw new Error("No GROQ_API_KEY");
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      temperature: 0.1,
      max_tokens: 900,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: VISION_PROMPT },
            { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Groq ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return parseJsonResponse(data?.choices?.[0]?.message?.content || "");
}

async function analyzeImageWithFallback(storageKey) {
  const url = `${R2_PUBLIC_BASE}/${storageKey.replace(/^\/+/, "")}`;
  const { base64, mimeType } = await fetchImageBase64(url);
  const providers = [callVisionGemini, callVisionOpenRouter, callVisionGroq];
  let lastErr;
  for (const fn of providers) {
    try {
      return await fn(base64, mimeType);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("All Vision providers failed");
}

function decodeHeaderConventions(vision, currentPaper, deptBySlug, deptById, isNewSplit = false) {
  const curCode = (currentPaper.paper_code || "").trim();
  const visCode = (vision.paper_code || "").trim();
  const code = (!curCode || /^(us-1|um-1|mid|sem)$/i.test(curCode) || isNewSplit)
    ? (visCode || curCode)
    : curCode;
  const codeUpper = code.toUpperCase();
  let level = vision.level_hint || null;
  let examType = currentPaper.exam_type || vision.exam_type_hint || "Semester";
  let semester = currentPaper.semester || vision.semester_hint || 1;
  if (isNewSplit || isSuspiciousTitle(currentPaper.subject_name, currentPaper.paper_code)) {
    if (vision.exam_type_hint) examType = vision.exam_type_hint;
    if (vision.semester_hint) semester = vision.semester_hint;
  }

  // Prefix conventions: UM -> UG Mid Semester, US -> UG Semester, PM -> PG Mid Semester, PS -> PG Semester
  if (/^UM[-_\s]/i.test(codeUpper)) {
    level = "UG";
    examType = "Mid Semester";
  } else if (/^US[-_\s]/i.test(codeUpper)) {
    level = "UG";
    examType = "Semester";
  } else if (/^PM[-_\s]/i.test(codeUpper)) {
    level = "PG";
    examType = "Mid Semester";
  } else if (/^PS[-_\s]/i.test(codeUpper)) {
    level = "PG";
    examType = "Semester";
  }

  // Extract Roman numeral semester from code like UM-II-..., US-IV-...
  const romMatch = codeUpper.match(/^(?:UM|US|PM|PS|UG|PG)[-_\s]+(VIII|VII|VI|IV|V|III|II|I)\b/);
  if (romMatch) {
    const parsedSem = romanToInt(romMatch[1]);
    if (parsedSem) semester = parsedSem;
  }

  // Normalize examType strictly
  const etLow = String(examType || "").toLowerCase();
  if (etLow.includes("mid") || etLow.includes("internal") || etLow.includes("sessional")) {
    examType = "Mid Semester";
  } else if (etLow.includes("practical") || etLow.includes("lab")) {
    examType = "Practical";
  } else {
    examType = "Semester";
  }

  // Department resolution
  let deptId = currentPaper.department_id;
  const currentDept = deptById.get(deptId);
  const hint = `${code} ${vision.department_hint || ""} ${vision.subject_name || ""}`.toLowerCase();

  const isCommonPaper = /\b(vac|aec|sec|mdc|es&dm|q&lt|environmental|ethics|indian constitution)\b/i.test(hint);
  if (isCommonPaper && currentDept?.slug === "ug-science-common") {
    deptId = currentDept.id;
  } else if (vision.department_hint || code) {
    const deptRules = [
      [/\bzool|\bzoo\b/, level === "PG" ? "msc-zoology" : "bsc-zoology"],
      [/\bbot\b|\bbotany\b/, level === "PG" ? "msc-botany" : "bsc-botany"],
      [/\bchem\b|\bchemistry\b/, level === "PG" ? "msc-chemistry" : "bsc-chemistry"],
      [/\bphys?\b|\bphysics\b/, level === "PG" ? "msc-physics" : "bsc-physics"],
      [/\bmath\b|\bmathematics\b/, level === "PG" ? "msc-mathematics" : "bsc-mathematics"],
      [/\bgeol\b|\bgeology\b/, level === "PG" ? "msc-geology" : "bsc-geology"],
      [/\bmca\b/, "mca-sfc"],
      [/\bbca\b/, "bca-sfc"],
      [/\bmba\b/, "mba-sfc"],
      [/\bbba\b/, "bba-sfc"],
      [/\bpgdca\b/, "pgdca-sfc"],
      [/\bhin(di)?\b/, level === "PG" ? "ma-hindi" : "ba-hindi"],
      [/\bedn\b|\beducation\b/, level === "PG" ? "ma-education" : "ba-education"],
      [/\beng(lish)?\b/, level === "PG" ? "ma-english" : "ba-english"],
      [/\bhist(ory)?\b/, level === "PG" ? "ma-history" : "ba-history"],
      [/\beco(nomics)?\b/, level === "PG" ? "ma-economics" : "ba-economics"],
      [/\bpol(\.?\s*sc)?\b|\bpolitical\b/, level === "PG" ? "ma-political-science" : "ba-political-science"],
      [/\bphil(osophy)?\b/, level === "PG" ? "ma-philosophy" : "ba-philosophy"],
      [/\bodia\b/, level === "PG" ? "ma-odia" : "ba-odia"],
      [/\bskt\b|\bsanskrit\b/, level === "PG" ? "ma-sanskrit" : "ba-sanskrit"],
      [/\bsoc(iology)?\b/, level === "PG" ? "ma-sociology" : "ba-sociology"],
      [/\bpsy(chology)?\b/, level === "PG" ? "ma-psychology" : "ba-psychology"],
      [/\bstat(istics)?\b/, level === "PG" ? "ma-statistics" : "ba-statistics"],
      [/\banth(ropology)?\b/, level === "PG" ? "ma-anthropology" : "ba-anthropology"],
      [/\bgeo(graphy)?\b/, level === "PG" ? "ma-geography" : "ba-geography"],
      [/\bcom(merce)?\b/, level === "PG" ? "mcom-commerce" : "bcom-commerce"],
    ];

    for (const [re, targetSlug] of deptRules) {
      if (re.test(hint) && deptBySlug.has(targetSlug)) {
        // Only override currentDept if currentDept is generic/wrong or matches Minor paper moved to its home dept
        if (
          currentDept?.slug !== targetSlug &&
          (isSuspiciousTitle(currentPaper.subject_name, currentPaper.paper_code) ||
            /minor|mdc|aec/i.test(currentPaper.subject_name || "") ||
            vision.has_top_exam_header)
        ) {
          // Keep currentDept when it's an explicit Minor paper for that dept? Actually keep Minor under its home dept if not suspicious, or target if matched.
          if (isSuspiciousTitle(currentPaper.subject_name, currentPaper.paper_code)) {
            deptId = deptBySlug.get(targetSlug).id;
          }
        }
        break;
      }
    }
  }

  const finalDept = deptById.get(deptId) || currentDept;
  const maxSem = finalDept?.slug === "pgdca-sfc" ? 2 : finalDept?.program_level === "PG" ? 4 : 8;
  semester = Math.min(Math.max(Number(semester) || 1, 1), maxSem);

  const curYear = new Date().getFullYear();
  let examYear = Number(vision.exam_year_hint || currentPaper.exam_year || curYear);
  if (examYear < 2020 || examYear > curYear) examYear = Math.min(Math.max(examYear, 2020), curYear);

  let subjectName = (!isNewSplit && !isSuspiciousTitle(currentPaper.subject_name, currentPaper.paper_code))
    ? currentPaper.subject_name.trim().replace(/\s+/g, " ")
    : (vision.subject_name || currentPaper.subject_name || "").trim().replace(/\s+/g, " ");
  if (isSuspiciousTitle(subjectName, code) && vision.ocr_excerpt) {
    subjectName = code ? `Paper ${code}` : "Question Paper";
  }

  return {
    departmentId: finalDept.id,
    deptShort: finalDept.short_name || finalDept.name,
    semester,
    examType,
    examYear,
    paperCode: code ? code.toUpperCase() : null,
    subjectName,
  };
}

function buildTitleAndSlug(meta, existingSlugs) {
  const codePart = meta.paperCode ? `(${meta.paperCode})` : "";
  const title = `${meta.deptShort} Sem ${meta.semester} ${meta.subjectName} ${codePart} ${meta.examType} Question Paper ${meta.examYear} – MPC Autonomous College`
    .replace(/\s+/g, " ")
    .trim();

  const baseSlug = slugifyText(
    [meta.deptShort, `sem-${meta.semester}`, meta.subjectName, meta.paperCode, meta.examType, meta.examYear]
      .filter(Boolean)
      .join("-")
  );
  let slug = baseSlug;
  let n = 2;
  while (existingSlugs.has(slug)) {
    slug = `${baseSlug}-${n++}`;
  }
  existingSlugs.add(slug);
  return { title, slug };
}

async function reorderPagesSafe(paperId, orderedImageIds) {
  // orderedImageIds[i] should become page_number = i + 1 (1..12)
  // First fetch current page numbers
  const { data: curRows } = await supabase
    .from("paper_images")
    .select("id, page_number")
    .eq("question_paper_id", paperId);
  const curMap = new Map((curRows || []).map((r) => [r.id, r.page_number]));
  const used = new Set((curRows || []).map((r) => r.page_number));

  const targetPairs = orderedImageIds.map((id, idx) => ({ id, target: idx + 1 }));
  // Check if already exact
  if (targetPairs.every((p) => curMap.get(p.id) === p.target)) return false;

  // Move any rows that need changing to temporary free slots in 1..12
  for (const p of targetPairs) {
    if (curMap.get(p.id) === p.target) continue;
    // If target slot is occupied by another row, move the occupant to a free slot in 12..1
    const occupant = targetPairs.find((o) => o.id !== p.id && curMap.get(o.id) === p.target);
    if (occupant) {
      let freeSlot = null;
      for (let s = 12; s >= 1; s--) {
        if (!used.has(s)) {
          freeSlot = s;
          break;
        }
      }
      if (!freeSlot) throw new Error(`No free slot in 1..12 to reorder paper ${paperId}`);
      const { error: moveErr } = await supabase
        .from("paper_images")
        .update({ page_number: freeSlot })
        .eq("id", occupant.id);
      if (moveErr) throw moveErr;
      used.delete(curMap.get(occupant.id));
      used.add(freeSlot);
      curMap.set(occupant.id, freeSlot);
    }

    const oldSlot = curMap.get(p.id);
    const { error: setErr } = await supabase
      .from("paper_images")
      .update({ page_number: p.target })
      .eq("id", p.id);
    if (setErr) throw setErr;
    used.delete(oldSlot);
    used.add(p.target);
    curMap.set(p.id, p.target);
  }
  return true;
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await fn(cur);
    }
  });
  await Promise.all(workers);
}

async function main() {
  console.log(`[clean-unbundle] Starting in --${MODE} mode...`);

  // 1. Load Departments, Semesters & Syllabi Knowledge Base
  let probe = await supabase.from("departments").select("id", { count: "exact", head: true });
  if (probe.error && SUPABASE_ANON_KEY) {
    console.log(`[clean-unbundle] Service key rejected (${probe.error.message}); using VITE_SUPABASE_ANON_KEY for read scan.`);
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  const [deptsRes, semsRes, syllabiRes, papersRes, imagesRes] =
    await Promise.all([
      supabase.from("departments").select("id, name, short_name, slug, program_level, is_active"),
      supabase.from("semesters").select("id, department_id, semester_number"),
      supabase.from("syllabi").select("id, department_id, semester, title, description"),
      supabase
        .from("question_papers")
        .select("*")
        .order("created_at", { ascending: true }),
      supabase
        .from("paper_images")
        .select("*")
        .order("page_number", { ascending: true }),
    ]);

  for (const [label, r] of [["departments", deptsRes], ["semesters", semsRes], ["syllabi", syllabiRes], ["question_papers", papersRes], ["paper_images", imagesRes]]) {
    if (r.error) console.warn(`[clean-unbundle] Query error on ${label}: ${r.error.message}`);
  }
  const depts = deptsRes.data;
  const sems = semsRes.data;
  const syllabi = syllabiRes.data;
  const papers = papersRes.data;
  const images = imagesRes.data;

  const deptById = new Map((depts || []).map((d) => [d.id, d]));
  const deptBySlug = new Map((depts || []).map((d) => [d.slug, d]));
  const semMap = new Map((sems || []).map((s) => [`${s.department_id}:${s.semester_number}`, s.id]));
  const syllabusByDept = new Map();
  for (const sy of syllabi || []) {
    if (!syllabusByDept.has(sy.department_id)) syllabusByDept.set(sy.department_id, []);
    syllabusByDept.get(sy.department_id).push(sy);
  }

  const imagesByPaper = new Map();
  for (const img of images || []) {
    if (!imagesByPaper.has(img.question_paper_id)) imagesByPaper.set(img.question_paper_id, []);
    imagesByPaper.get(img.question_paper_id).push(img);
  }

  console.log(
    `[clean-unbundle] Loaded ${depts?.length || 0} departments, ${syllabi?.length || 0} syllabi, ${papers?.length || 0} papers, ${images?.length || 0} images.`
  );

  // 2. Identify images needing Vision scan:
  //    - All images of multi-image papers (to detect mixed bundles & page order)
  //    - Images of single-image papers with suspicious title/code or missing ocr_text
  const cache = loadCache();
  const imagesToScan = [];
  for (const p of papers || []) {
    const pImgs = imagesByPaper.get(p.id) || [];
    const needsSingleScan =
      pImgs.length === 1 &&
      (!p.ocr_text || !p.ocr_text.trim() || isSuspiciousTitle(p.subject_name, p.paper_code));
    if (pImgs.length > 1 || needsSingleScan) {
      for (const img of pImgs) {
        if (!cache[img.id]) {
          imagesToScan.push({ paper: p, img });
        }
      }
    }
  }

  console.log(
    `[clean-unbundle] Vision cache hits: ${Object.keys(cache).length}. Images to scan now: ${imagesToScan.length}.`
  );

  let scannedNow = 0;
  let scanErrors = 0;
  if (!SKIP_VISION) {
    await runPool(imagesToScan, 2, async ({ img }) => {
      try {
        await new Promise((r) => setTimeout(r, 350));
        const vision = await analyzeImageWithFallback(img.storage_key);
        cache[img.id] = vision;
        scannedNow++;
        if (scannedNow % 15 === 0 || scannedNow === imagesToScan.length) {
          saveCache(cache);
          console.log(`[clean-unbundle] Vision scanned ${scannedNow}/${imagesToScan.length} (errors: ${scanErrors})`);
        }
      } catch (err) {
        scanErrors++;
        console.warn(`[clean-unbundle] Vision error for ${img.storage_key}: ${err.message}`);
      }
    });
  }
  if (scannedNow > 0) saveCache(cache);

  // 3. Plan Unbundling, Page Re-Ordering, and Metadata Cleaning
  const existingSlugs = new Set((papers || []).map((p) => p.slug));
  const usedFingerprints = new Set(
    (papers || []).map(
      (p) => `${p.department_id}:${p.semester}:${normalizeKey(p.subject_name)}:${p.exam_type}:${p.exam_year}`
    )
  );

  let splitBundleCount = 0;
  let newPapersFromSplit = 0;
  let reorderedPaperCount = 0;
  let metadataCleanedCount = 0;
  const sampleChanges = [];
  const sqlStatements = [
    "-- Auto-generated by scripts/clean-and-unbundle-papers.mjs",
    "ALTER TABLE public.paper_images DROP CONSTRAINT IF EXISTS uq_paper_images_page;",
  ];
  const sqlLit = (v) =>
    v === null || v === undefined
      ? "NULL"
      : `E'${String(v).replace(/\\/g, "\\\\").replace(/'/g, "''").replace(/\r?\n/g, "\\n")}'`;

  for (const p of papers || []) {
    const pImgs = (imagesByPaper.get(p.id) || []).slice().sort((a, b) => a.page_number - b.page_number);
    if (pImgs.length === 0) continue;

    // Group images into distinct papers if multiple images have distinct top exam headers
    const groups = [];
    for (const img of pImgs) {
      const v = cache[img.id] || {};
      const codeNorm = normalizeKey(v.paper_code || "");
      const subjNorm = normalizeKey(v.subject_name || "");
      const isHeader = Boolean(v.has_top_exam_header);

      if (groups.length === 0) {
        groups.push({ headerVision: v, codeNorm, subjNorm, imgs: [img] });
      } else if (
        isHeader &&
        ((codeNorm && groups[0].codeNorm && codeNorm !== groups[0].codeNorm) ||
          (codeNorm && !groups.some((g) => g.codeNorm === codeNorm)) ||
          (subjNorm && !codeNorm && groups.every((g) => g.subjNorm && g.subjNorm !== subjNorm)))
      ) {
        // Distinct new paper header found!
        const existingGroup = codeNorm ? groups.find((g) => g.codeNorm === codeNorm) : null;
        if (existingGroup) {
          existingGroup.imgs.push(img);
        } else {
          groups.push({ headerVision: v, codeNorm, subjNorm, imgs: [img] });
        }
      } else {
        // Continuation or same paper: attach to matching header group or latest group
        const matchingGroup = codeNorm ? groups.find((g) => g.codeNorm === codeNorm) : null;
        (matchingGroup || groups[groups.length - 1]).imgs.push(img);
      }
    }

    const isSplit = groups.length > 1;
    if (isSplit) {
      splitBundleCount++;
      newPapersFromSplit += groups.length - 1;
    }

    // Order pages within each group so header page is ALWAYS page_number = 1
    for (let gIdx = 0; gIdx < groups.length; gIdx++) {
      const grp = groups[gIdx];
      grp.imgs.sort((a, b) => {
        const va = cache[a.id] || {};
        const vb = cache[b.id] || {};
        const ha = va.has_top_exam_header ? 0 : 1;
        const hb = vb.has_top_exam_header ? 0 : 1;
        if (ha !== hb) return ha - hb;
        const pa = va.detected_page_number ?? 999;
        const pb = vb.detected_page_number ?? 999;
        if (pa !== pb) return pa - pb;
        const qa = va.first_question_number ?? 999;
        const qb = vb.first_question_number ?? 999;
        if (qa !== qb) return qa - qb;
        return a.page_number - b.page_number;
      });

      const orderChanged = grp.imgs.some((im, idx) => im.page_number !== idx + 1);
      if (orderChanged && !isSplit) reorderedPaperCount++;

      const leadVision = cache[grp.imgs[0].id] || grp.headerVision || {};
      const decoded = decodeHeaderConventions(leadVision, p, deptBySlug, deptById, isSplit && gIdx > 0);
      const combinedOcr = grp.imgs
        .map((im) => (cache[im.id]?.ocr_excerpt || "").trim())
        .filter(Boolean)
        .join("\n\n");

      const needsMetaUpdate =
        isSplit ||
        isSuspiciousTitle(p.subject_name, p.paper_code) ||
        decoded.departmentId !== p.department_id ||
        decoded.semester !== p.semester ||
        decoded.examType !== p.exam_type ||
        decoded.examYear !== p.exam_year ||
        (decoded.paperCode && decoded.paperCode !== p.paper_code) ||
        (!p.ocr_text && combinedOcr.length > 10);

      if (needsMetaUpdate && !isSplit) metadataCleanedCount++;

      if (sampleChanges.length < 20 && (isSplit || orderChanged || needsMetaUpdate)) {
        sampleChanges.push({
          action: isSplit ? (gIdx === 0 ? "SPLIT_PRIMARY" : "SPLIT_NEW") : orderChanged ? "REORDER+CLEAN" : "CLEAN_META",
          before: `${p.title} (${grp.imgs.map((x) => `p${x.page_number}`).join(",")})`,
          after: `${decoded.deptShort} Sem ${decoded.semester} ${decoded.subjectName} (${decoded.paperCode || "—"}) ${decoded.examType} ${decoded.examYear} [${grp.imgs.length}p]`,
        });
      }

      // Emit atomic SQL statements for both --dry-run inspection and --execute migration
      if (gIdx === 0) {
        if (orderChanged || isSplit) {
          for (let i = 0; i < grp.imgs.length; i++) {
            if (grp.imgs[i].page_number !== i + 1) {
              sqlStatements.push(
                `UPDATE public.paper_images SET page_number = ${i + 1} WHERE id = ${sqlLit(grp.imgs[i].id)};`
              );
            }
          }
        }
        if (needsMetaUpdate) {
          let subj = decoded.subjectName;
          let fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
          const oldFp = `${p.department_id}:${p.semester}:${normalizeKey(p.subject_name)}:${p.exam_type}:${p.exam_year}`;
          if (fp !== oldFp && usedFingerprints.has(fp)) {
            subj = decoded.paperCode ? `${subj} (${decoded.paperCode})` : `${subj} (${p.id.slice(0, 4)})`;
            fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
          }
          usedFingerprints.delete(oldFp);
          usedFingerprints.add(fp);

          existingSlugs.delete(p.slug);
          const { title, slug } = buildTitleAndSlug({ ...decoded, subjectName: subj }, existingSlugs);
          const ocrSet =
            !p.ocr_text && combinedOcr
              ? `, ocr_text = ${sqlLit(combinedOcr)}, ocr_status = 'auto_extracted'`
              : "";
          sqlStatements.push(
            `UPDATE public.question_papers SET department_id = ${sqlLit(decoded.departmentId)}, semester = ${decoded.semester}, semester_id = ${sqlLit(semMap.get(`${decoded.departmentId}:${decoded.semester}`) || p.semester_id)}, subject_name = ${sqlLit(subj)}, paper_code = ${sqlLit(decoded.paperCode)}, exam_type = ${sqlLit(decoded.examType)}, exam_year = ${decoded.examYear}, title = ${sqlLit(title)}, slug = ${sqlLit(slug)}${ocrSet} WHERE id = ${sqlLit(p.id)};`
          );
        }
      } else {
        let subj = decoded.subjectName;
        let fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
        if (usedFingerprints.has(fp)) {
          subj = decoded.paperCode ? `${subj} (${decoded.paperCode})` : `${subj} (${grp.imgs[0].id.slice(0, 4)})`;
          fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
        }
        usedFingerprints.add(fp);

        const newPaperId = crypto.randomUUID();
        const { title, slug } = buildTitleAndSlug({ ...decoded, subjectName: subj }, existingSlugs);
        sqlStatements.push(
          `INSERT INTO public.question_papers (id, department_id, semester, semester_id, subject_name, subject_normalized, paper_code, exam_type, exam_year, title, slug, note, status, uploaded_by_name, ocr_text, ocr_status, approved_at) VALUES (${sqlLit(newPaperId)}, ${sqlLit(decoded.departmentId)}, ${decoded.semester}, ${sqlLit(semMap.get(`${decoded.departmentId}:${decoded.semester}`) || null)}, ${sqlLit(subj)}, ${sqlLit(normalizeKey(subj))}, ${sqlLit(decoded.paperCode)}, ${sqlLit(decoded.examType)}, ${decoded.examYear}, ${sqlLit(title)}, ${sqlLit(slug)}, ${sqlLit(p.note || null)}, ${sqlLit(p.status)}, ${sqlLit(p.uploaded_by_name || "Student Contributor")}, ${sqlLit(combinedOcr || null)}, ${sqlLit(combinedOcr ? "auto_extracted" : "pending")}, ${sqlLit(p.approved_at || null)});`
        );
        for (let i = 0; i < grp.imgs.length; i++) {
          sqlStatements.push(
            `UPDATE public.paper_images SET question_paper_id = ${sqlLit(newPaperId)}, page_number = ${i + 1} WHERE id = ${sqlLit(grp.imgs[i].id)};`
          );
        }
      }

      if (false && MODE === "execute") {
        if (gIdx === 0) {
          // Primary record: update metadata + reorder pages
          if (orderChanged) {
            await reorderPagesSafe(p.id, grp.imgs.map((im) => im.id));
          }
          if (needsMetaUpdate) {
            // Ensure unique fingerprint before updating
            let subj = decoded.subjectName;
            let fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
            const oldFp = `${p.department_id}:${p.semester}:${normalizeKey(p.subject_name)}:${p.exam_type}:${p.exam_year}`;
            if (fp !== oldFp && usedFingerprints.has(fp)) {
              subj = decoded.paperCode ? `${subj} (${decoded.paperCode})` : `${subj} (${p.id.slice(0, 4)})`;
              fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
            }
            usedFingerprints.delete(oldFp);
            usedFingerprints.add(fp);

            existingSlugs.delete(p.slug);
            const { title, slug } = buildTitleAndSlug({ ...decoded, subjectName: subj }, existingSlugs);
            const patch = {
              department_id: decoded.departmentId,
              semester: decoded.semester,
              semester_id: semMap.get(`${decoded.departmentId}:${decoded.semester}`) || p.semester_id,
              subject_name: subj,
              paper_code: decoded.paperCode,
              exam_type: decoded.examType,
              exam_year: decoded.examYear,
              title,
              slug,
            };
            if (!p.ocr_text && combinedOcr) {
              patch.ocr_text = combinedOcr;
              patch.ocr_status = "auto_extracted";
            }
            const { error: upErr } = await supabase.from("question_papers").update(patch).eq("id", p.id);
            if (upErr) {
              console.warn(`[clean-unbundle] Update failed for ${p.id}: ${upErr.message}`);
            }
          }
        } else {
          // Split into brand new standalone question_papers row!
          let subj = decoded.subjectName;
          let fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
          if (usedFingerprints.has(fp)) {
            subj = decoded.paperCode ? `${subj} (${decoded.paperCode})` : `${subj} (${grp.imgs[0].id.slice(0, 4)})`;
            fp = `${decoded.departmentId}:${decoded.semester}:${normalizeKey(subj)}:${decoded.examType}:${decoded.examYear}`;
          }
          usedFingerprints.add(fp);

          const { title, slug } = buildTitleAndSlug({ ...decoded, subjectName: subj }, existingSlugs);
          const { data: newPaper, error: insErr } = await supabase
            .from("question_papers")
            .insert({
              department_id: decoded.departmentId,
              semester: decoded.semester,
              semester_id: semMap.get(`${decoded.departmentId}:${decoded.semester}`) || null,
              subject_name: subj,
              subject_normalized: normalizeKey(subj),
              paper_code: decoded.paperCode,
              exam_type: decoded.examType,
              exam_year: decoded.examYear,
              title,
              slug,
              note: p.note || null,
              status: p.status,
              uploaded_by_name: p.uploaded_by_name || "Student Contributor",
              ocr_text: combinedOcr || null,
              ocr_status: combinedOcr ? "auto_extracted" : "pending",
              approved_at: p.approved_at,
            })
            .select("id")
            .single();

          if (insErr || !newPaper) {
            console.warn(`[clean-unbundle] Split insert failed for ${title}: ${insErr?.message}`);
            continue;
          }

          // Reassign matching images to newPaper with sequential page_number 1..N
          for (let i = 0; i < grp.imgs.length; i++) {
            const { error: mvErr } = await supabase
              .from("paper_images")
              .update({ question_paper_id: newPaper.id, page_number: i + 1 })
              .eq("id", grp.imgs[i].id);
            if (mvErr) console.warn(`[clean-unbundle] Move image failed: ${mvErr.message}`);
          }
        }
      }
    }
  }

  sqlStatements.push(
    "ALTER TABLE public.paper_images ADD CONSTRAINT uq_paper_images_page UNIQUE (question_paper_id, page_number);"
  );
  const sqlOutPath = path.resolve("scripts/generated-unbundle-patch.sql");
  fs.writeFileSync(sqlOutPath, sqlStatements.join("\n") + "\n", "utf8");
  console.log(`[clean-unbundle] Wrote ${sqlStatements.length} SQL statements to ${sqlOutPath}`);

  console.log("\n================ AUDIT & PLAN SUMMARY ================");
  console.log(`Mode:                       --${MODE}`);
  console.log(`Total papers scanned:       ${papers?.length || 0}`);
  console.log(`Bundled papers to split:    ${splitBundleCount} (+${newPapersFromSplit} new standalone papers)`);
  console.log(`Multi-page papers reordered:${reorderedPaperCount}`);
  console.log(`Papers metadata/OCR cleaned:${metadataCleanedCount}`);
  console.log(`Sample Before -> After:`);
  for (const s of sampleChanges) {
    console.log(`  [${s.action}]`);
    console.log(`    BEFORE: ${s.before}`);
    console.log(`    AFTER:  ${s.after}`);
  }
  console.log("======================================================\n");
}

main().catch((err) => {
  console.error("[clean-unbundle] Fatal:", err);
  process.exit(1);
});
