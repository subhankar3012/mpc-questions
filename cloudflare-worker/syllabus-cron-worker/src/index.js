/**
 * MPC Questions — Production Background Syllabus PDF Text Extractor Cron Worker
 * Strictly processes public.syllabi ONLY (1 row per run, zero AI/OCR API cost).
 * Uses `unpdf` (serverless PDF.js) to extract clean, crawlable semantic HTML.
 * Automatically sleeps when idle and wakes on the next cron tick when a new syllabus is uploaded.
 */

import { extractText, getDocumentProxy } from "unpdf";

function log(level, tag, message, extra = {}) {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level,
      tag,
      message,
      ...extra,
    })
  );
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildPageHtml(pageNumber, rawText) {
  const normalized = String(rawText || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) return "";

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const safe = escapeHtml(block).replace(/\n/g, "<br>");
      return `<p>${safe}</p>`;
    })
    .join("\n");

  return `<section class="syllabus-page" data-page="${pageNumber}">\n<h3>Page ${pageNumber}</h3>\n${paragraphs}\n</section>`;
}

function supabaseHeaders(env, prefer = "return=representation") {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
    Prefer: prefer,
  };
}

async function fetchNextPending(env) {
  const select =
    "id,slug,title,file_url,page_count,extract_status,extract_attempts,extract_updated_at";
  const url = `${env.SUPABASE_URL}/rest/v1/syllabi?select=${select}&extract_status=eq.pending&file_url=not.is.null&order=created_at.asc&limit=1`;
  const res = await fetch(url, { headers: supabaseHeaders(env) });
  if (!res.ok) {
    throw new Error(`Supabase fetchNextPending failed: HTTP ${res.status} ${await res.text()}`);
  }
  const rows = await res.json();
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

async function claimRowAtomic(env, row) {
  const claimTs = new Date().toISOString();
  const url = `${env.SUPABASE_URL}/rest/v1/syllabi?id=eq.${encodeURIComponent(row.id)}&extract_status=eq.pending`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: supabaseHeaders(env),
    body: JSON.stringify({
      extract_status: "ongoing",
      extract_remark: "Extracting PDF text (Cloudflare Worker / unpdf)...",
      extract_error: null,
      extract_updated_at: claimTs,
    }),
  });
  if (!res.ok) {
    throw new Error(`Supabase claim failed: HTTP ${res.status} ${await res.text()}`);
  }
  const updated = await res.json();
  return Array.isArray(updated) && updated.length > 0 ? claimTs : null;
}

async function updateRow(env, id, patch, claimTs = null) {
  let url = `${env.SUPABASE_URL}/rest/v1/syllabi?id=eq.${encodeURIComponent(id)}`;
  if (claimTs) {
    url += `&extract_status=eq.ongoing&extract_updated_at=eq.${encodeURIComponent(claimTs)}`;
  }
  const res = await fetch(url, {
    method: "PATCH",
    headers: supabaseHeaders(env),
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    throw new Error(`Supabase update failed: HTTP ${res.status} ${await res.text()}`);
  }
  const updated = await res.json();
  return Array.isArray(updated) && updated.length > 0;
}

function extractR2Key(fileUrl, r2PublicBase) {
  if (!fileUrl || !r2PublicBase) return null;
  const base = r2PublicBase.replace(/\/+$/, "");
  if (!fileUrl.startsWith(base + "/")) return null;
  const rawPath = fileUrl.slice(base.length + 1).split("?")[0];
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}

async function loadPdfBytes(env, fileUrl) {
  const maxBytes = Number(env.MAX_PDF_BYTES || 26214400);
  const r2Key = extractR2Key(fileUrl, env.R2_PUBLIC_BASE);

  if (r2Key && env.MPC_PAPERS) {
    const obj = await env.MPC_PAPERS.get(r2Key);
    if (obj) {
      if (obj.size > maxBytes) {
        throw new Error(`PDF exceeds max size cap (${obj.size} > ${maxBytes} bytes)`);
      }
      return { bytes: new Uint8Array(await obj.arrayBuffer()), source: "R2" };
    }
    log("warn", "[R2_MISS]", `key=${r2Key} not found in R2; falling back to HTTP fetch`);
  }

  const res = await fetch(fileUrl);
  if (!res.ok) {
    throw new Error(`PDF download failed: HTTP ${res.status}`);
  }
  const contentLen = Number(res.headers.get("content-length") || 0);
  if (contentLen > maxBytes) {
    throw new Error(`PDF exceeds max size cap (${contentLen} > ${maxBytes} bytes)`);
  }
  const buf = await res.arrayBuffer();
  if (buf.byteLength > maxBytes) {
    throw new Error(`PDF exceeds max size cap (${buf.byteLength} > ${maxBytes} bytes)`);
  }
  return { bytes: new Uint8Array(buf), source: "HTTP" };
}

async function extractSyllabusPdf(env, fileUrl) {
  const { bytes, source } = await loadPdfBytes(env, fileUrl);
  let pdf = null;
  try {
    pdf = await getDocumentProxy(bytes);
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    const pageTexts = Array.isArray(text) ? text : [String(text || "")];

    const sections = [];
    let textPages = 0;
    let totalChars = 0;

    for (let i = 0; i < pageTexts.length; i++) {
      const pageNum = i + 1;
      const cleaned = String(pageTexts[i] || "").trim();
      if (cleaned.length > 0) {
        textPages++;
        totalChars += cleaned.length;
        const section = buildPageHtml(pageNum, cleaned);
        if (section) sections.push(section);
      }
    }

    const extractedHtml = sections.join("\n");
    if (!extractedHtml || totalChars < 20) {
      throw new Error(
        `Extracted text too short or empty (pages=${totalPages}, text_pages=${textPages}, chars=${totalChars})`
      );
    }

    return { extractedHtml, totalPages, textPages, totalChars, source };
  } finally {
    if (pdf && pdf.loadingTask && typeof pdf.loadingTask.destroy === "function") {
      try {
        await pdf.loadingTask.destroy();
      } catch {
        // Ignore teardown errors
      }
    }
  }
}

async function processOneRow(env) {
  const maxAttempts = Number(env.MAX_ATTEMPTS || 2);
  const row = await fetchNextPending(env);
  if (!row) {
    log("info", "[IDLE]", "No pending syllabus PDFs found.");
    return { status: "idle" };
  }

  const slug = row.slug || row.id;
  const title = row.title || slug;
  const fileUrl = String(row.file_url || "").trim();

  const claimTs = await claimRowAtomic(env, row);
  if (!claimTs) {
    log("info", "[SKIP_CLAIMED]", `slug=${slug} already claimed by another runner`);
    return { status: "skipped", slug };
  }

  const t0 = Date.now();
  try {
    log("info", "[START]", `slug=${slug} title=${title}`);
    const { extractedHtml, totalPages, textPages, totalChars, source } =
      await extractSyllabusPdf(env, fileUrl);
    const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
    const remark = `Done: ${textPages}/${totalPages}p extracted | ${totalChars.toLocaleString("en-US")} chars | ${elapsed}s (CF Worker/${source}/unpdf)`;

    const patch = {
      extracted_html: extractedHtml,
      extract_status: "done",
      extract_pages: totalPages,
      extract_chars: totalChars,
      extract_remark: remark,
      extract_error: null,
      extract_updated_at: new Date().toISOString(),
    };
    if (!row.page_count) {
      patch.page_count = totalPages;
    }

    const saved = await updateRow(env, row.id, patch, claimTs);
    if (!saved) {
      log("warn", "[CONFLICT]", `slug=${slug} claim lost before save; skipping`);
      return { status: "skipped", slug };
    }

    log("info", "[DONE]", `slug=${slug} | ${remark}`);
    return { status: "done", slug, totalPages, textPages, totalChars, elapsedSeconds: Number(elapsed), source };
  } catch (err) {
    const errMsg = String(err && err.message ? err.message : err).slice(0, 480);
    const nextAttempts = Number(row.extract_attempts || 0) + 1;
    const nowIso = new Date().toISOString();

    if (nextAttempts < maxAttempts) {
      await updateRow(env, row.id, {
        extract_status: "pending",
        extract_attempts: nextAttempts,
        extract_error: errMsg,
        extract_remark: `Retry ${nextAttempts}/${maxAttempts}: ${errMsg.slice(0, 220)}`,
        extract_updated_at: nowIso,
      });
      log("warn", "[RETRY]", `slug=${slug} attempt=${nextAttempts}/${maxAttempts} | ${errMsg}`);
      return { status: "retry", slug, error: errMsg };
    }

    await updateRow(env, row.id, {
      extract_status: "failed",
      extract_attempts: nextAttempts,
      extract_error: errMsg,
      extract_remark: `Failed (${nextAttempts}/${maxAttempts}): ${errMsg.slice(0, 220)}`,
      extract_updated_at: nowIso,
    });
    log("error", "[FAILED]", `slug=${slug} attempt=${nextAttempts}/${maxAttempts} | ${errMsg}`);
    return { status: "failed", slug, error: errMsg };
  }
}

function isAuthorized(request, env) {
  if (!env.CRON_SECRET) return false;
  const auth = request.headers.get("Authorization") || "";
  const headerSecret = request.headers.get("X-Cron-Secret") || "";
  return auth === `Bearer ${env.CRON_SECRET}` || headerSecret === env.CRON_SECRET;
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      processOneRow(env).catch((err) => {
        log("error", "[CRON_ERROR]", String(err && err.message ? err.message : err));
      })
    );
  },

  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({
        ok: true,
        worker: "mpc-syllabus-cron-worker",
        engine: "unpdf",
        table: "public.syllabi",
        schedule: "*/5 * * * *",
      });
    }

    if (url.pathname === "/status" && request.method === "GET") {
      if (!isAuthorized(request, env)) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
      }
      const res = await fetch(`${env.SUPABASE_URL}/rest/v1/v_syllabus_extract_summary?select=*`, {
        headers: supabaseHeaders(env, "return=minimal"),
      });
      if (!res.ok) {
        return Response.json({ error: `HTTP ${res.status}` }, { status: 500 });
      }
      return Response.json({ ok: true, summary: await res.json() });
    }

    if (url.pathname === "/run-now" && request.method === "POST") {
      if (!isAuthorized(request, env)) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
      }
      const result = await processOneRow(env);
      return Response.json({ ok: true, result });
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  },
};
