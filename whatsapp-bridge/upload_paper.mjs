import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(rootDir, ".env") });
const prodEnv = {
  VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
  VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
  VITE_R2_WORKER_URL: process.env.VITE_R2_WORKER_URL,
  VITE_SITE_URL: process.env.VITE_SITE_URL,
  WORKER_ADMIN_JWT: process.env.WORKER_ADMIN_JWT,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
};
dotenv.config({ path: path.join(rootDir, ".env.local"), override: true });
if (process.env.FORCE_PROD_SUPABASE === "true") {
  process.env.VITE_SUPABASE_URL = prodEnv.VITE_SUPABASE_URL;
  process.env.VITE_SUPABASE_ANON_KEY = prodEnv.VITE_SUPABASE_ANON_KEY;
  process.env.VITE_R2_WORKER_URL = prodEnv.VITE_R2_WORKER_URL;
  process.env.VITE_SITE_URL = prodEnv.VITE_SITE_URL;
  if (prodEnv.WORKER_ADMIN_JWT) process.env.WORKER_ADMIN_JWT = prodEnv.WORKER_ADMIN_JWT;
  if (prodEnv.SUPABASE_SERVICE_ROLE_KEY) {
    process.env.SUPABASE_SERVICE_ROLE_KEY = prodEnv.SUPABASE_SERVICE_ROLE_KEY;
  } else {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  }
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL / VITE_SUPABASE_URL or key in env.");
}

const supabase = createClient(supabaseUrl, supabaseKey);

const WORKER_URL = (process.env.VITE_R2_WORKER_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
const SITE_BASE_URL = (process.env.VITE_SITE_URL || "http://localhost:5173").replace(/\/+$/, "");
const ADMIN_JWT = (process.env.WORKER_ADMIN_JWT || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeKey(str) {
  return String(str || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "");
}

async function resolveOrCreatePaperTag({ name, code, shortTag, courseId }) {
  const normalized = normalizeKey(name);
  const { data: existing } = await supabase
    .from("papers")
    .select("id, name, code")
    .eq("normalized_name", normalized)
    .limit(1);

  let paperId;
  if (existing && existing.length > 0) {
    paperId = existing[0].id;
  } else {
    paperId = crypto.randomUUID();
    const { error } = await supabase.from("papers").insert({
      id: paperId,
      name,
      code: code || null,
      slug: `${slugify(name)}-${paperId.slice(0, 6)}`,
      short_tag: shortTag || null,
      normalized_name: normalized,
    });
    if (error) throw new Error(`papers insert failed: ${error.message}`);
  }

  const { data: linkRow, error: linkCheckErr } = await supabase
    .from("course_papers")
    .select("id")
    .eq("course_id", courseId)
    .eq("paper_id", paperId)
    .maybeSingle();
  if (linkCheckErr) throw new Error(`course_papers check failed: ${linkCheckErr.message}`);

  if (!linkRow) {
    const { error: linkErr } = await supabase.from("course_papers").insert({
      course_id: courseId,
      paper_id: paperId,
    });
    if (linkErr) throw new Error(`course_papers link failed: ${linkErr.message}`);
  }

  return paperId;
}

export async function uploadWebpToR2(paperId, pageNumber, webpPath) {
  if (!ADMIN_JWT) {
    throw new Error("Missing WORKER_ADMIN_JWT for authenticated worker upload.");
  }
  const bytes = fs.readFileSync(webpPath);
  const res = await fetch(`${WORKER_URL}/upload/admin`, {
    method: "POST",
    headers: {
      "Content-Type": "image/webp",
      "X-Paper-Id": paperId,
      "X-Page-Number": String(pageNumber),
      Authorization: `Bearer ${ADMIN_JWT}`,
    },
    body: bytes,
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`R2 upload failed (${res.status}): ${txt}`);
  }
  const data = await res.json();
  if (!data?.storageKey) {
    throw new Error(`R2 response missing storageKey: ${JSON.stringify(data)}`);
  }
  return data;
}

async function rollbackR2Paper(paperId) {
  if (!ADMIN_JWT) return;
  await fetch(`${WORKER_URL}/delete`, {
    method: "DELETE",
    headers: {
      "X-Paper-Id": paperId,
      Authorization: `Bearer ${ADMIN_JWT}`,
    },
  }).catch(() => {});
}

export async function uploadQuestionPaper(spec) {
  const {
    departmentId: rawDeptId,
    courseId,
    paperName,
    paperCode,
    semester,
    year,
    examType: rawExamType,
    title,
    uploadedByName,
    pages,
  } = spec;

  const departmentId = rawDeptId || courseId;
  const examType =
    rawExamType === "Mid-Sem" ? "Mid Semester" : rawExamType === "Regular" ? "Semester" : rawExamType;

  const { data: semRow } = await supabase
    .from("semesters")
    .select("id")
    .eq("department_id", departmentId)
    .eq("semester_number", semester)
    .maybeSingle();

  const subjectNorm = normalizeKey(paperName);
  const { data: dup } = await supabase
    .from("question_papers")
    .select("id, slug, title, status")
    .eq("department_id", departmentId)
    .eq("semester", semester)
    .eq("subject_normalized", subjectNorm)
    .eq("exam_year", year)
    .eq("exam_type", examType)
    .limit(1);

  if (dup && dup.length > 0) {
    return {
      skipped: true,
      id: dup[0].id,
      slug: dup[0].slug,
      title: dup[0].title,
      status: dup[0].status,
      url: `${SITE_BASE_URL}/questions/${dup[0].slug || dup[0].id}`,
    };
  }

  const qpId = crypto.randomUUID();
  const qpRow = {
    id: qpId,
    department_id: departmentId,
    semester_id: semRow?.id || null,
    subject_name: paperName,
    subject_normalized: subjectNorm,
    paper_code: paperCode || null,
    semester,
    exam_year: year,
    exam_type: examType,
    title: title || "",
    slug: slugify(`${title || paperName}-${qpId.slice(0, 6)}`),
    uploaded_by_name: uploadedByName || "Student Contributor",
    status: "approved",
  };

  const { data: created, error: qpErr } = await supabase
    .from("question_papers")
    .insert(qpRow)
    .select("id, slug, title, status")
    .single();
  if (qpErr) throw new Error(`question_papers insert failed: ${qpErr.message}`);

  try {
    const imageInserts = [];
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const r2 = await uploadWebpToR2(qpId, i + 1, p.webpPath);
      imageInserts.push({
        question_paper_id: qpId,
        storage_key: r2.storageKey,
        page_number: i + 1,
        original_filename: p.originalFilename || `page_${i + 1}.webp`,
        mime_type: "image/webp",
        file_size: r2.fileSize || p.size,
        width: p.width,
        height: p.height,
      });
    }

    const { error: imgErr } = await supabase.from("paper_images").insert(imageInserts);
    if (imgErr) throw new Error(`paper_images insert failed: ${imgErr.message}`);
  } catch (err) {
    await rollbackR2Paper(qpId);
    await supabase.from("question_papers").delete().eq("id", qpId);
    throw err;
  }

  return {
    skipped: false,
    id: qpId,
    slug: created?.slug,
    title: created?.title || title,
    status: created?.status || "pending",
    pages: pages.length,
    url: `${SITE_BASE_URL}/questions/${created?.slug || qpId}`,
  };
}
