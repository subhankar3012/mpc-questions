import { cleanPageStart } from "../../ocr-display.mjs";
import { requestPagesBuild } from "../../publishing-events.mjs";
/**
 * MPC Questions - Production Background OCR Cron Worker
 *
 * Implements OCR_PRODUCTION_SPEC.md adapted cleanly for:
 * - Database: Supabase PostgreSQL (`public.question_papers` + `public.paper_images`)
 * - Storage:  Cloudflare R2 (`MPC_PAPERS` binding, fallback `R2_PUBLIC_BASE`)
 *
 * Key Guarantees (Accuracy > Speed):
 * - Strictly row-by-row: locks 1 paper row as 'ongoing', extracts ALL of its pages
 *   with 5.0s pacing (12 RPM, safely below Gemini's 15 RPM free-tier cap), auto-detects
 *   printed page numbers (`ocr-tag` -> `header-footer` -> `cover-header` -> `filename`),
 *   sorts continuously (Page 1 -> N), saves clean UTF-8 HTML + plain text, marks 'done',
 *   and ONLY THEN moves to the next row.
 * - Verified fallback chain (`gemini-2.5-flash` strictly excluded as deprecated 404):
 *     1. gemini:gemini-3.5-flash-lite (25s timeout)
 *     2. gemini:gemini-flash-lite-latest (25s timeout; skipped if step 1 returned 429)
 *     3. openrouter:google/gemma-4-26b-a4b-it:free (20s timeout, optional key)
 *     4. openrouter:openrouter/free (20s timeout, optional key)
 * - Exact retry & pause state machine:
 *     * Success        -> ocr_job_status='done', ocr_error=NULL, next_retry_at=NULL [DONE]
 *     * HTTP 429/quota -> ocr_job_status='pending', ocr_attempts UNCHANGED,
 *                         next_retry_at=now+Retry-After(or 15m), abort batch [PAUSE]
 *     * Error 1/2      -> ocr_job_status='pending', ocr_attempts=1,
 *                         next_retry_at=now+5m [RETRY]
 *     * Error 2/2      -> ocr_job_status='failed', ocr_attempts=2,
 *                         next_retry_at=NULL, move to next row [SKIP/FAILED]
 * - Non-destructive: never overwrites `admin_verified` OCR, metadata, slugs, or file URLs.
 * - Zero `<pre>`/`<code>` wrappers so frontend KaTeX renders math/physics/chemistry cleanly.
 */

const DEFAULT_PRIMARY_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_SECONDARY_MODEL = "gemini-flash-lite-latest";
const DEFAULT_OR_GEMMA_MODEL = "google/gemma-4-26b-a4b-it:free";
const DEFAULT_OR_FREE_MODEL = "openrouter/free";

const DEFAULT_BATCH_SIZE = 1; // Row-by-row accuracy first
const DEFAULT_MAX_ATTEMPTS = 2; // Spec: 1/2 -> +5m retry, 2/2 -> 'failed'
const DEFAULT_MAX_PAGES = 12;
const DEFAULT_PACE_DELAY_MS = 5000; // 12 RPM (safely below Gemini 15 RPM free-tier limit)
const DEFAULT_RATE_LIMIT_PAUSE_MS = 15 * 60 * 1000; // +15m
const DEFAULT_RETRY_DELAY_MS = 5 * 60 * 1000; // +5m
const STALE_ONGOING_MS = 10 * 60 * 1000; // Recover rows stuck in 'ongoing' > 10m

// Verbatim compact system prompt from OCR_PRODUCTION_SPEC.md (htmlMode=false)
const COMPACT_OCR_SYSTEM_PROMPT = [
  "Output ONLY PAGE:<num_or_1_if_Full_Marks/F.M./Time_header_else_?> on the very first line.",
  "Transcribe ALL printed text verbatim — DO NOT stop after exam header; ALWAYS include ALL questions on Page 1.",
  "Whenever a printed diagram/figure/graph/circuit/sketch appears, place this marker RIGHT BELOW that exact question/sub-part (before OR or the next question):",
  "[[DIAGRAM:<ymin>,<xmin>,<ymax>,<xmax>|<short_label>]] (normalized 0-1000 coords; include ALL outer vertex labels, arrows & edge weights with generous left/right padding).",
  "Ignore handwritten ticks, circles, notes & printer codes (M-100/M-350).",
  "- Exact scripts: English/Odia/Hindi/Sanskrit/Bengali/Urdu.",
  "- Keep headers (PART-I, SECTION-D), Q.<n> [<marks>], sub-parts ((a)/a)/a).), options (i)-(iv), OR.",
  "- Plain ___ for blanks (never \\_). Do NOT wrap ordinals/marks in LaTeX.",
  "- Math/Physics: LaTeX $...$/$$...$$ (\\vec,\\hat,\\nabla,\\partial,\\int,\\pu{}). Chem: $\\ce{...}$.",
  "- No markdown fences.",
].join("\n");

class RateLimitError extends Error {
  constructor(message, status = 429, retryMs = DEFAULT_RATE_LIMIT_PAUSE_MS) {
    super(message);
    this.name = "RateLimitError";
    this.status = status;
    this.isRateLimit = true;
    this.retryMs = retryMs;
  }
}

function logEvent(level, tag, message, data = {}) {
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    tag,
    message,
    ...data,
  });
  if (level === "error") console.error(entry);
  else if (level === "warn") console.warn(entry);
  else console.log(entry);
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function sleep(ms) {
  if (!ms || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function truncate(str, max = 260) {
  const s = String(str ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 3)}...` : s;
}

function getConfig(env) {
  const supabaseUrl = String(env.SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = String(env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const ocrApiKey = String(env.OCR_API_KEY || env.GEMINI_API_KEY || "").trim();
  const openRouterApiKey = String(env.OPENROUTER_API_KEY || "").trim();
  const r2PublicBase = String(env.R2_PUBLIC_BASE || "").replace(/\/+$/, "");

  const primaryModel = String(env.OCR_MODEL || DEFAULT_PRIMARY_MODEL).trim();
  const secondaryModel = String(env.OCR_SECONDARY_MODEL || DEFAULT_SECONDARY_MODEL).trim();
  const orGemmaModel = String(env.OPENROUTER_MODEL || DEFAULT_OR_GEMMA_MODEL).trim();
  const orFreeModel = String(env.OPENROUTER_FALLBACK_MODEL || DEFAULT_OR_FREE_MODEL).trim();

  const rawBatch = Number.parseInt(String(env.BATCH_SIZE || DEFAULT_BATCH_SIZE), 10);
  const batchSize = Number.isFinite(rawBatch) ? Math.min(3, Math.max(1, rawBatch)) : DEFAULT_BATCH_SIZE;

  const rawAttempts = Number.parseInt(String(env.MAX_ATTEMPTS || DEFAULT_MAX_ATTEMPTS), 10);
  const maxAttempts = Number.isFinite(rawAttempts) ? Math.min(5, Math.max(1, rawAttempts)) : DEFAULT_MAX_ATTEMPTS;

  const rawPages = Number.parseInt(String(env.MAX_PAGES_PER_PAPER || DEFAULT_MAX_PAGES), 10);
  const maxPages = Number.isFinite(rawPages) ? Math.min(20, Math.max(1, rawPages)) : DEFAULT_MAX_PAGES;

  const rawPace = Number.parseInt(String(env.PACE_DELAY_MS ?? DEFAULT_PACE_DELAY_MS), 10);
  const paceDelayMs = Number.isFinite(rawPace) ? Math.min(15000, Math.max(0, rawPace)) : DEFAULT_PACE_DELAY_MS;

  return {
    supabaseUrl,
    serviceKey,
    ocrApiKey,
    openRouterApiKey,
    r2PublicBase,
    primaryModel,
    secondaryModel,
    orGemmaModel,
    orFreeModel,
    batchSize,
    maxAttempts,
    maxPages,
    paceDelayMs,
  };
}

/** Constant-time HMAC-SHA256 secret comparison (no length/prefix timing leak). */
async function timingSafeEquals(candidate, expected) {
  if (!candidate || !expected) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode("mpc-ocr-cron-compare-v1"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const [sigA, sigB] = await Promise.all([
    crypto.subtle.sign("HMAC", key, enc.encode(String(candidate))),
    crypto.subtle.sign("HMAC", key, enc.encode(String(expected))),
  ]);
  const a = new Uint8Array(sigA);
  const b = new Uint8Array(sigB);
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length && i < b.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

function extractSecretFromRequest(request) {
  const headerSecret = request.headers.get("X-Cron-Secret");
  if (headerSecret) return headerSecret.trim();
  const auth = request.headers.get("Authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isQuotaOrRateLimitBody(text) {
  return /RESOURCE_EXHAUSTED|RATE_LIMIT_EXCEEDED|quota exceeded|too many requests|rate limit/i.test(
    String(text || "")
  );
}

function isTransientLocationError(text) {
  return /User location is not supported|FAILED_PRECONDITION/i.test(String(text || ""));
}

function parseRetryAfterMs(headers) {
  const raw = headers?.get?.("retry-after");
  if (!raw) return DEFAULT_RATE_LIMIT_PAUSE_MS;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs > 0) {
    return Math.min(60 * 60 * 1000, Math.max(60 * 1000, Math.round(secs * 1000)));
  }
  const dateMs = Date.parse(raw);
  if (Number.isFinite(dateMs) && dateMs > Date.now()) {
    return Math.min(60 * 60 * 1000, Math.max(60 * 1000, dateMs - Date.now()));
  }
  return DEFAULT_RATE_LIMIT_PAUSE_MS;
}

/**
 * Post-processing cleanup reused verbatim from OCR_PRODUCTION_SPEC.md:
 * - Converts \rule{...}{...} and \text{___} blanks cleanly
 * - Protects LaTeX math spans ($...$, $$...$$, \(...\), \[...\])
 * - Converts escaped Markdown underscores (\_) -> plain underscores (_)
 * - Strips printer codes (M-100/M-350), [ Cont... / PTO, and box artifacts
 */
function cleanEscapedUnderscores(raw) {
  let s = String(raw || "");
  // Strip accidental markdown code fences if wrapped by the model
  s = s.replace(/^\s*```(?:markdown|text|latex|html)?\s*/i, "").replace(/\s*```\s*$/i, "");
  // 0. Strip stray PAGE:<n> / "Line 1: PAGE:<n>" echoes anywhere in body
  s = s.replace(/^\s*(?:Line\s*\d+\s*:\s*)?PAGE\s*:\s*(?:\d{1,3}|\?)\s*$/gim, "");

  // 0a. Unwrap LaTeX ordinals like $\text{V}^{\text{th}}$, $\text{V}^\text{th}$, $\text{III}^{\text{RD}}$, $\mathrm{II}^{\mathrm{nd}}$ -> Vth, IIIRD, IInd
  s = s.replace(
    /\$\s*\\(?:text|mathrm|textbf)\{\s*([IVX]+|\d+)\s*\}\s*\^\s*(?:\{\s*(?:\\(?:text|mathrm|textbf)\{\s*)?(st|nd|rd|th)(?:\s*\})?\s*\}|\\(?:text|mathrm|textbf)\{\s*(st|nd|rd|th)\s*\})\s*\$/gi,
    (_, num, s1, s2) => `${num}${s1 || s2}`
  );
  s = s.replace(
    /\$\s*([IVX]+|\d+)\s*\^\s*(?:\{\s*(?:\\(?:text|mathrm|textbf)\{\s*)?(st|nd|rd|th)(?:\s*\})?\s*\}|\\(?:text|mathrm|textbf)\{\s*(st|nd|rd|th)\s*\})\s*\$/gi,
    (_, num, s1, s2) => `${num}${s1 || s2}`
  );
  // Also handle bare \text{V}^{\text{th}} or \text{V}^\text{th} outside $...$
  s = s.replace(
    /\\(?:text|mathrm|textbf)\{\s*([IVX]+|\d+)\s*\}\s*\^\s*(?:\{\s*(?:\\(?:text|mathrm|textbf)\{\s*)?(st|nd|rd|th)(?:\s*\})?\s*\}|\\(?:text|mathrm|textbf)\{\s*(st|nd|rd|th)\s*\})/gi,
    (_, num, s1, s2) => `${num}${s1 || s2}`
  );

  // 0b. Unwrap marks multipliers like [5$\times$8], [$12 \times 1$], [$2\times 5 = 10$] -> [5×8], [12×1], [2×5=10]
  s = s.replace(
    /\[\s*\$?\s*(\d+)\s*\$?\s*\\times\s*\$?\s*(\d+)\s*(?:=\s*(\d+)\s*)?\$?\s*\]/gi,
    (_, a, b, eq) => (eq ? `[${a}×${b}=${eq}]` : `[${a}×${b}]`)
  );
  s = s.replace(
    /\[\s*(\d+)\s*\$\s*\\times\s*\$\s*(\d+)\s*(?:=\s*(\d+)\s*)?\]/gi,
    (_, a, b, eq) => (eq ? `[${a}×${b}=${eq}]` : `[${a}×${b}]`)
  );

  // 0c. Unwrap plain-number marks wrapped in $...$ (e.g. [$20$] -> [20], F.M. $10$ -> F.M. 10, standalone $20$ -> 20)
  s = s.replace(/\[\s*\$\s*(\d+(?:\.\d+)?)\s*\$\s*\]/g, "[$1]");
  s = s.replace(/(?<!\\)\$\s*(\d+(?:\.\d+)?)\s*\$/g, "$1");

  // 0d. Convert \rule{2cm}{0.15mm} & \text{___} blanks inside LaTeX math mode
  s = s.replace(/\$\s*\\rule\{[^}]*\}\{[^}]*\}\s*\$/g, "______");
  s = s.replace(/\\rule\{[^}]*\}\{[^}]*\}/g, "\\underline{\\quad}");
  s = s.replace(/\\text\{\s*(?:\\?_)+\s*\}/g, "\\underline{\\quad}");

  // 1. Protect LaTeX math spans so \\ and math escapes stay intact
  const blocks = [];
  const temp = s.replace(
    /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$(?:\\.|[^$\\\n])+\$)/g,
    (m) => `\u0000M${blocks.push(m) - 1}\u0000`
  );

  // 2. Clean escaped underscores, printer codes, continuation markers & box glyphs
  const cleaned = temp
    .replace(/\\_/g, "_")
    .replace(/^\s*M\s*[-–]\s*\d{2,4}\s*$/gim, "")
    .replace(/^\s*\[\s*(?:cont\.{0,3}|turn\s*over|p\.t\.o\.?)\s*\]?\s*$/gim, "")
    .replace(/^\s*[□■]+\s*$/gm, "")
    .replace(/[ \t]+\n/g, "\n")
    // Compact excessive blank lines (Gemini often emits \n\n between every single line)
    .replace(/\n{2,}/g, "\n")
    .trim();

  // 3. Restore protected LaTeX math spans untouched
  return cleaned.replace(/\u0000M(\d+)\u0000/g, (_, idx) => blocks[Number(idx)]);
}

/**
 * Exact page-number detection priority from OCR_PRODUCTION_SPEC.md:
 *   1. ocr-tag        (`PAGE:<n>` on line 1)
 *   2. header-footer  (`[ 2 ]`, `Page 2`, `P-3`, `- 2 -`)
 *   3. standalone-num (single number line at very top/bottom)
 *   4. cover-header   (`Full Marks`, `F.M.`, `Time -`, `Mid-Sem-Examination`, etc.)
 *   5. filename       (`page-02.webp`, `pg_3`, `p-1`)
 *   6. none           (unknown -> sorted to end)
 */
function detectPageNumber(rawText, storageKey = "", totalPages = 1) {
  const lines = String(rawText || "").split(/\r?\n/);
  const firstLine = (lines[0] || "").trim();
  const maxValidPage = Math.max(1, Number(totalPages) || 1);

  // Strip first-line PAGE:<n> tag (even if model echoed "Line 1: PAGE:<n>")
  const tagMatch = firstLine.match(/^(?:Line\s*\d+\s*:\s*)?PAGE\s*:\s*(\d{1,3}|\?)\s*$/i);
  let body = tagMatch ? lines.slice(1).join("\n").trim() : String(rawText || "");
  // Also guard against a stray second-line "Line 1: PAGE:<n>" echo
  body = body.replace(/^\s*(?:Line\s*\d+\s*:\s*)?PAGE\s*:\s*(?:\d{1,3}|\?)\s*\r?\n/i, "").trim();

  // Single-page exam papers can NEVER be Page 10 or Page 20 (Full Marks misread)
  if (maxValidPage === 1) {
    return { pageNum: 1, source: "single-page", body };
  }

  // 1. First-line PAGE:<n> tag (ONLY if within [1, totalPages], and reject false PAGE:1 on non-cover pages)
  const hasCoverHeader =
    /full\s*marks?|F\.?\s*M\.?\s*[-:]|time\s*[-:]|answer\s+all\s+(?:groups|questions)|mid[-\s]?sem(?:ester)?[-\s]+examination|figures\s+in\s+the\s+right[-\s]+hand\s+margin/i.test(
      body
    );
  if (tagMatch) {
    const num = Number.parseInt(tagMatch[1], 10);
    if (Number.isFinite(num) && num >= 1 && num <= maxValidPage) {
      if (num === 1 && !hasCoverHeader) {
        // Ignore likely hallucinated PAGE:1 on a continuation spread (let header-footer/db order win)
      } else {
        return { pageNum: num, source: "ocr-tag", body };
      }
    }
  }

  const nonEmpty = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const edges = [...nonEmpty.slice(0, 3), ...nonEmpty.slice(-3)];

  // 2. header-footer patterns (within [1, totalPages])
  for (const line of edges) {
    const hf =
      line.match(/^\[\s*(\d{1,3})\s*\]$/) ||
      line.match(/^page\s*[-:.]?\s*(\d{1,3})$/i) ||
      line.match(/^p\s*[-.]\s*(\d{1,3})$/i) ||
      line.match(/^[-–—]\s*(\d{1,3})\s*[-–—]$/);
    if (hf) {
      const n = Number.parseInt(hf[1], 10);
      if (n >= 1 && n <= maxValidPage) return { pageNum: n, source: "header-footer", body };
    }
  }

  // 3. cover-header detection -> Page 1 (checked BEFORE standalone-num so F.M. 10/20 never wins!)
  if (
    /full\s*marks?|F\.?\s*M\.?\s*[-:]|time\s*[-:]|answer\s+all\s+(?:groups|questions)|mid[-\s]?sem(?:ester)?[-\s]+examination|figures\s+in\s+the\s+right[-\s]+hand\s+margin/i.test(
      body
    )
  ) {
    return { pageNum: 1, source: "cover-header", body };
  }

  // 4. standalone-num at top/bottom edge (within [1, totalPages])
  for (const line of edges) {
    if (/^\d{1,2}$/.test(line)) {
      const n = Number.parseInt(line, 10);
      if (n >= 1 && n <= maxValidPage) return { pageNum: n, source: "standalone-num", body };
    }
  }

  // 5. filename / storage_key fallback (within [1, totalPages])
  const fnMatch = String(storageKey || "").match(/(?:page|pg|p)[\s_\-]*(\d{1,3})/i);
  if (fnMatch) {
    const n = Number.parseInt(fnMatch[1], 10);
    if (n >= 1 && n <= maxValidPage) return { pageNum: n, source: "filename", body };
  }

  return { pageNum: null, source: "none", body };
}

/**
 * Extracts inline [[DIAGRAM:ymin,xmin,ymax,xmax|label]] markers without losing text.
 * Replaces each marker in-place with a clean semantic annotation line.
 */
function formatDiagramMarkers(text) {
  const diagrams = [];
  const formatted = String(text || "").replace(
    /\[\[DIAGRAM:\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*(?:\|\s*([^\]]*?))?\]\]/gi,
    (_, ymin, xmin, ymax, xmax, label) => {
      const cleanLabel = String(label || "Figure").trim() || "Figure";
      const idx = diagrams.length + 1;
      diagrams.push({
        index: idx,
        label: cleanLabel,
        box: [Number(ymin), Number(xmin), Number(ymax), Number(xmax)],
      });
      return `[Diagram ${idx}: ${cleanLabel} — refer to scanned page]`;
    }
  );
  return { formatted, diagrams };
}

/** Quick continuity sanity check: detects Q.1 start & missing question numbers. */
function analyzeQuestionContinuity(fullText) {
  const nums = new Set();
  for (const m of String(fullText || "").matchAll(/^\s*(?:Q\.?\s*)?(\d{1,2})\s*[.)]\s+/gim)) {
    const n = Number.parseInt(m[1], 10);
    if (n >= 1 && n <= 30) nums.add(n);
  }
  const sorted = [...nums].sort((a, b) => a - b);
  if (!sorted.length) return { questionNums: [], startsAtOne: null, gaps: [] };
  const gaps = [];
  for (let i = sorted[0]; i < sorted[sorted.length - 1]; i++) {
    if (!nums.has(i)) gaps.push(`Q.${i}`);
  }
  return { questionNums: sorted, startsAtOne: sorted[0] === 1, gaps };
}

/**
 * Builds clean, XSS-safe, continuous semantic HTML for all pages of a paper.
 * NEVER uses <pre> or <code> wrappers (KaTeX auto-render skips those tags).
 */
function buildContinuousPaperHtml(sortedPages) {
  return sortedPages
    .map((p, idx) => {
      const displayNum = p.detectedPageNum ?? idx + 1;
      const escapedBody = escapeHtml(p.formattedText);
      const sourceAttr = escapeHtml(p.pageSource || "unknown");
      const diagAttr = p.diagrams.length ? ` data-diagrams="${p.diagrams.length}"` : "";
      return (
        `<section class="ocr-page" data-page="${displayNum}" data-page-source="${sourceAttr}"${diagAttr}>` +
        `<h3>Page ${displayNum}</h3>` +
        `<div class="plain-page-body" style="white-space:pre-wrap;">${escapedBody}</div>` +
        `</section>`
      );
    })
    .join("\n")
    .trim();
}

function uint8ArrayToBase64(bytes) {
  const chunkSize = 0x8000;
  const chunks = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(chunks.join(""));
}

async function supabaseFetch(cfg, pathWithQuery, options = {}) {
  const res = await fetch(`${cfg.supabaseUrl}${pathWithQuery}`, {
    ...options,
    headers: {
      apikey: cfg.serviceKey,
      Authorization: `Bearer ${cfg.serviceKey}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase HTTP ${res.status} on ${pathWithQuery}: ${truncate(body, 260)}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function fetchDuePendingPapers(cfg) {
  const nowIso = new Date().toISOString();
  const staleIso = new Date(Date.now() - STALE_ONGOING_MS).toISOString();
  // Picks due 'pending' rows OR recovers any stale 'ongoing' row stuck > 10 min
  const orClause = [
    `and(ocr_job_status.eq.pending,or(next_retry_at.is.null,next_retry_at.lte.${nowIso}))`,
    `and(ocr_job_status.eq.ongoing,or(ocr_updated_at.is.null,ocr_updated_at.lte.${staleIso}))`,
  ].join(",");

  const query =
    "/rest/v1/question_papers" +
    "?select=id,slug,title,paper_code,ocr_status,ocr_text,extracted_questions_html,ocr_html,ocr_job_status,ocr_attempts,ocr_tokens_total" +
    "&status=eq.approved" + writableOcr +
    `&or=(${encodeURIComponent(orClause)})` +
    "&order=created_at.asc" +
    `&limit=${cfg.batchSize}`;
  return (await supabaseFetch(cfg, query)) || [];
}

async function fetchPaperImages(cfg, paperId) {
  const query =
    "/rest/v1/paper_images" +
    `?select=id,storage_key,page_number,mime_type&question_paper_id=eq.${encodeURIComponent(paperId)}` +
    `&order=page_number.asc&limit=${cfg.maxPages}`;
  return (await supabaseFetch(cfg, query)) || [];
}

async function fetchImageBytes(env, cfg, storageKey, fallbackMime) {
  const key = String(storageKey || "").replace(/^\/+/, "");
  if (!key) throw new Error("Empty storage_key");

  if (env.MPC_PAPERS) {
    const obj = await env.MPC_PAPERS.get(key);
    if (obj) {
      const buf = await obj.arrayBuffer();
      return {
        bytes: new Uint8Array(buf),
        mimeType: obj.httpMetadata?.contentType || fallbackMime || "image/webp",
      };
    }
  }

  if (cfg.r2PublicBase) {
    const res = await fetch(`${cfg.r2PublicBase}/${key}`, {
      signal: AbortSignal.timeout(20000),
    });
    if (res.ok) {
      const buf = await res.arrayBuffer();
      return {
        bytes: new Uint8Array(buf),
        mimeType: res.headers.get("content-type") || fallbackMime || "image/webp",
      };
    }
    throw new Error(`Image fetch failed (${res.status}) for ${key}`);
  }

  throw new Error(`Image not found in R2 for ${key}`);
}

async function callGeminiProvider(cfg, model, base64Data, mimeType) {
  // Hard guard: never invoke deprecated gemini-2.5-flash
  if (/^gemini-2\.5-flash$/i.test(model)) {
    throw new Error("Excluded deprecated model: gemini-2.5-flash (HTTP 404)");
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(cfg.ocrApiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      system_instruction: { parts: [{ text: COMPACT_OCR_SYSTEM_PROMPT }] },
      contents: [
        {
          parts: [
            { text: "Transcribe this exam page verbatim following system instructions." },
            { inline_data: { mime_type: mimeType, data: base64Data } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 4096,
      },
    }),
  });

  if (res.status === 429) {
    const errText = await res.text().catch(() => "");
    throw new RateLimitError(
      `Gemini ${model} HTTP 429: ${truncate(errText, 160)}`,
      429,
      parseRetryAfterMs(res.headers)
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (isQuotaOrRateLimitBody(errText)) {
      throw new RateLimitError(
        `Gemini ${model} quota exhausted (HTTP ${res.status}): ${truncate(errText, 160)}`,
        res.status,
        parseRetryAfterMs(res.headers)
      );
    }
    if (isTransientLocationError(errText)) {
      throw new RateLimitError(
        `Gemini ${model} edge location unsupported (HTTP ${res.status}): ${truncate(errText, 160)}`,
        res.status,
        DEFAULT_RETRY_DELAY_MS
      );
    }
    throw new Error(`Gemini ${model} HTTP ${res.status}: ${truncate(errText, 180)}`);
  }

  const data = await res.json();
  const candidate = data?.candidates?.[0];
  const finishReason = candidate?.finishReason;
  if (finishReason && finishReason !== "STOP") {
    throw new Error(`Gemini ${model} incomplete stop reason: ${finishReason}`);
  }
  const rawText = candidate?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!rawText.trim()) {
    throw new Error(`Gemini ${model} empty output (finishReason=${finishReason || "unknown"})`);
  }

  return {
    provider: "gemini",
    model,
    rawText,
    tokens: Number(data?.usageMetadata?.totalTokenCount || 0),
  };
}

async function callOpenRouterProvider(cfg, model, base64Data, mimeType) {
  if (!cfg.openRouterApiKey) {
    throw new Error("OPENROUTER_API_KEY not configured");
  }

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.openRouterApiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://mpcquestions.com",
      "X-Title": "MPC Questions OCR Worker",
    },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_tokens: 4096,
      messages: [
        { role: "system", content: COMPACT_OCR_SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            { type: "text", text: "Transcribe this exam page verbatim following system instructions." },
            { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64Data}` } },
          ],
        },
      ],
    }),
  });

  if (res.status === 429) {
    const errText = await res.text().catch(() => "");
    throw new RateLimitError(
      `OpenRouter ${model} HTTP 429: ${truncate(errText, 160)}`,
      429,
      parseRetryAfterMs(res.headers)
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (isQuotaOrRateLimitBody(errText)) {
      throw new RateLimitError(
        `OpenRouter ${model} quota exhausted (HTTP ${res.status}): ${truncate(errText, 160)}`,
        res.status,
        parseRetryAfterMs(res.headers)
      );
    }
    throw new Error(`OpenRouter ${model} HTTP ${res.status}: ${truncate(errText, 180)}`);
  }

  const data = await res.json();
  const choice = data?.choices?.[0];
  const finishReason = choice?.finish_reason;
  if (finishReason && finishReason !== "stop" && finishReason !== "end_turn") {
    throw new Error(`OpenRouter ${model} incomplete finish_reason: ${finishReason}`);
  }
  const rawText = String(choice?.message?.content || "").trim();
  if (!rawText) {
    throw new Error(`OpenRouter ${model} empty output`);
  }

  return {
    provider: "openrouter",
    model: data?.model || model,
    rawText,
    tokens: Number(data?.usage?.total_tokens || 0),
  };
}

/**
 * Verified 4-step fallback chain from OCR_PRODUCTION_SPEC.md:
 *   1. gemini-3.5-flash-lite (25s)
 *   2. gemini-flash-lite-latest (25s) — skipped automatically if step 1 hit 429
 *   3. openrouter:google/gemma-4-26b-a4b-it:free (20s) — if OPENROUTER_API_KEY set
 *   4. openrouter:openrouter/free (20s) — if OPENROUTER_API_KEY set
 *   (Groq disabled due to verified HTTP 404 on current free tier account)
 */
async function runFallbackChain(cfg, imageBytes, mimeType) {
  const base64Data = uint8ArrayToBase64(imageBytes);
  const errors = [];
  let geminiRateLimited = false;
  let lastRateLimitErr = null;

  // Step 1: Gemini primary
  if (cfg.ocrApiKey) {
    try {
      return await callGeminiProvider(cfg, cfg.primaryModel, base64Data, mimeType);
    } catch (err) {
      errors.push(err.message);
      if (err instanceof RateLimitError) {
        geminiRateLimited = true;
        lastRateLimitErr = err;
      }
    }

    // Step 2: Gemini secondary (skip if Step 1 hit 429 — shares same 15 RPM quota)
    if (!geminiRateLimited && cfg.secondaryModel && cfg.secondaryModel !== cfg.primaryModel) {
      try {
        return await callGeminiProvider(cfg, cfg.secondaryModel, base64Data, mimeType);
      } catch (err) {
        errors.push(err.message);
        if (err instanceof RateLimitError) {
          geminiRateLimited = true;
          lastRateLimitErr = err;
        }
      }
    }
  }

  // Step 3 & 4: OpenRouter free vision fallbacks (only if OPENROUTER_API_KEY configured)
  if (cfg.openRouterApiKey) {
    const orModels = [cfg.orGemmaModel, cfg.orFreeModel].filter(
      (m, i, arr) => Boolean(m) && arr.indexOf(m) === i
    );
    for (const m of orModels) {
      try {
        return await callOpenRouterProvider(cfg, m, base64Data, mimeType);
      } catch (err) {
        errors.push(err.message);
        if (err instanceof RateLimitError) lastRateLimitErr = err;
      }
    }
  }

  // If ANY rate limit occurred and no fallback succeeded, propagate RateLimitError
  // so caller pauses cleanly WITHOUT incrementing ocr_attempts!
  if (lastRateLimitErr) {
    throw new RateLimitError(
      errors.join(" | "),
      lastRateLimitErr.status,
      lastRateLimitErr.retryMs
    );
  }

  throw new Error(errors.join(" | ") || "No OCR providers configured");
}

// Use the same PostgREST predicate at selection, claim and every final write.
const writableOcr = "&and=(" + [
  "or(ocr_status.is.null,ocr_status.neq.admin_verified)",
  ...["ocr_text", "ocr_html", "extracted_questions_html"].map(field =>
    "or(" + field + ".is.null," + field + ".eq.\"\")"),
].join(",") + ")";

async function claimPaperRowAtomic(cfg, paper) {
  const claimTs = new Date().toISOString();
  const staleIso = new Date(Date.now() - STALE_ONGOING_MS).toISOString();
  const orClause = [
    `and(ocr_job_status.eq.pending,or(next_retry_at.is.null,next_retry_at.lte.${claimTs}))`,
    `and(ocr_job_status.eq.ongoing,or(ocr_updated_at.is.null,ocr_updated_at.lte.${staleIso}))`,
  ].join(",");

  const path =
    `/rest/v1/question_papers?id=eq.${encodeURIComponent(paper.id)}` +
    "&status=eq.approved" + writableOcr +
    `&or=(${encodeURIComponent(orClause)})`;

  const updated = await supabaseFetch(cfg, path, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      ocr_job_status: "ongoing",
      ocr_remark: "Ongoing: loading scans",
      ocr_updated_at: claimTs,
    }),
  });

  if (!Array.isArray(updated) || updated.length === 0) {
    return null; // Already claimed by another concurrent runner
  }
  return claimTs;
}

async function finalizePaperRowConditional(cfg, paper, claimTs, patch) {
  let path =
    `/rest/v1/question_papers?id=eq.${encodeURIComponent(paper.id)}` +
    "&status=eq.approved" + writableOcr +
    "&ocr_job_status=eq.ongoing" +
    `&ocr_updated_at=eq.${encodeURIComponent(claimTs)}`;

  const updated = await supabaseFetch(cfg, path, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(patch),
  });

  return Array.isArray(updated) && updated.length > 0;
}

async function processSinglePaperRow(env, cfg, paper, claimTs) {
  const images = await fetchPaperImages(cfg, paper.id);
  if (!images.length) throw new Error("No paper_images rows found for paper");

  const extractedPages = [];
  const modelsUsed = new Set();
  let totalTokens = 0;
  let totalDiagrams = 0;

  for (let i = 0; i < images.length; i++) {
    // 5.0s pacing between pages (12 RPM, safely below Gemini 15 RPM free-tier cap)
    if (i > 0 && cfg.paceDelayMs > 0) {
      await sleep(cfg.paceDelayMs);
    }

    const img = images[i];
    const { bytes, mimeType } = await fetchImageBytes(env, cfg, img.storage_key, img.mime_type);
    const ocrResult = await runFallbackChain(cfg, bytes, mimeType);
    modelsUsed.add(`${ocrResult.provider}:${ocrResult.model}`);
    totalTokens += Number(ocrResult.tokens || 0);

    const detected = detectPageNumber(ocrResult.rawText, img.storage_key, images.length);
    const pageText = cleanPageStart(detected.body);
    if (/(?:\\ ){40,}/.test(pageText)) throw new Error("Malformed repeated OCR output");
    const cleanedText = cleanEscapedUnderscores(pageText);
    const { formatted, diagrams } = formatDiagramMarkers(cleanedText);
    if (!formatted || formatted.trim().length < 10) {
      throw new Error(`Cleaned OCR output empty or too short on page ${i + 1} (${formatted.trim().length} chars)`);
    }
    totalDiagrams += diagrams.length;

    extractedPages.push({
      originalIdx: i,
      dbPageNumber: Number(img.page_number) || i + 1,
      detectedPageNum: detected.pageNum,
      pageSource: detected.source,
      formattedText: formatted,
      diagrams,
    });
  }

  // Auto-sort safely: trust detectedPageNum ONLY when every page has a unique,
  // in-range number within [1, totalPages]; otherwise fall back to dbPageNumber
  // upload order to avoid duplicate "Page 1" headers or shuffled spreads.
  const allDetected = extractedPages.every(
    (p) => p.detectedPageNum !== null && p.detectedPageNum >= 1 && p.detectedPageNum <= extractedPages.length
  );
  const uniqueNums = new Set(extractedPages.map((p) => p.detectedPageNum));
  const hasCollisions = uniqueNums.size !== extractedPages.length;

  let sortFallbackUsed = false;
  if (allDetected && !hasCollisions) {
    extractedPages.sort((a, b) => a.detectedPageNum - b.detectedPageNum);
  } else {
    sortFallbackUsed = extractedPages.length > 1;
    extractedPages.sort((a, b) => a.dbPageNumber - b.dbPageNumber);
    // Normalize sequential display numbering on collision/missing fallback
    extractedPages.forEach((p, idx) => {
      if (hasCollisions || p.detectedPageNum === null || p.detectedPageNum > extractedPages.length) {
        p.detectedPageNum = idx + 1;
        p.pageSource = sortFallbackUsed ? `${p.pageSource}->db-order` : p.pageSource;
      }
    });
  }

  const finalHtml = buildContinuousPaperHtml(extractedPages);
  const plainText = extractedPages.map((p) => p.formattedText).join("\n\n").trim();
  if (!plainText || plainText.length < 10) {
    throw new Error(`Assembled OCR text empty or too short (${plainText.length} chars)`);
  }
  const continuity = analyzeQuestionContinuity(plainText);
  const pageOrderDesc = extractedPages
    .map((p) => `${p.detectedPageNum ?? "?"}(${p.pageSource})`)
    .join("→");
  const modelList = [...modelsUsed].join(",");

  const remarkParts = [
    `Done: ${extractedPages.length} pg via ${modelList}`,
    `order: ${pageOrderDesc}`,
    totalTokens > 0 ? `tokens: ${totalTokens}` : null,
    totalDiagrams > 0 ? `diagrams: ${totalDiagrams}` : null,
    continuity.gaps.length ? `gaps: ${continuity.gaps.join(",")}` : null,
  ].filter(Boolean);

  const patch = {
    ocr_html: finalHtml,
    ocr_job_status: "done",
    ocr_error: null,
    ocr_remark: truncate(remarkParts.join(" | "), 500),
    ocr_model_used: truncate(modelList, 160),
    ocr_tokens_total: Number(paper.ocr_tokens_total || 0) + totalTokens,
    next_retry_at: null,
    ocr_updated_at: new Date().toISOString(),
  };

  patch.extracted_questions_html = finalHtml;
  patch.ocr_text = plainText;
  patch.ocr_status = "auto_extracted";

  const saved = await finalizePaperRowConditional(cfg, paper, claimTs, patch);
  if (!saved) {
    logEvent("warn", "[CONFLICT]", `id=${paper.id} slug=${paper.slug} skipped final write (admin verified or claim lost mid-OCR)`);
    return { skipped: true, reason: "write_conflict" };
  }
  return {
    pages: extractedPages.length,
    pageOrder: pageOrderDesc,
    models: modelList,
    tokens: totalTokens,
    diagrams: totalDiagrams,
    gaps: continuity.gaps,
  };
}

async function runOcrBatch(env, triggerSource) {
  const cfg = getConfig(env);
  if (!cfg.supabaseUrl || !cfg.serviceKey || (!cfg.ocrApiKey && !cfg.openRouterApiKey)) {
    const missing = [
      !cfg.supabaseUrl && "SUPABASE_URL",
      !cfg.serviceKey && "SUPABASE_SERVICE_ROLE_KEY",
      !cfg.ocrApiKey && !cfg.openRouterApiKey && "OCR_API_KEY (or OPENROUTER_API_KEY)",
    ].filter(Boolean);
    logEvent("error", "[CONFIG]", `Missing required bindings/secrets: ${missing.join(", ")}`, { triggerSource });
    return { ok: false, error: `Missing required bindings/secrets: ${missing.join(", ")}` };
  }

  const summary = {
    ok: true,
    triggerSource,
    primaryModel: cfg.primaryModel,
    batchSize: cfg.batchSize,
    checked: 0,
    completed: 0,
    retried: 0,
    failed: 0,
    rateLimited: false,
    items: [],
  };

  const papers = await fetchDuePendingPapers(cfg);
  summary.checked = papers.length;

  if (papers.length === 0) {
    logEvent("info", "[IDLE]", "No due pending/stale OCR rows found.", { triggerSource });
    return summary;
  }

  logEvent("info", "[START]", `Processing ${papers.length} paper row(s) strictly row-by-row.`, {
    triggerSource,
    primaryModel: cfg.primaryModel,
    paceDelayMs: cfg.paceDelayMs,
  });

  for (const paper of papers) {
    const claimTs = await claimPaperRowAtomic(cfg, paper);
    if (!claimTs) {
      summary.items.push({ id: paper.id, status: "skipped", reason: "not_claimed" });
      continue;
    }
    const finish = async patch => {
      const saved = await finalizePaperRowConditional(cfg, paper, claimTs, patch);
      if (!saved) summary.items.push({ id: paper.id, status: "skipped", reason: "write_conflict" });
      return saved;
    };
    try {
      const result = await processSinglePaperRow(env, cfg, paper, claimTs);
      if (result.skipped) {
        summary.items.push({ id: paper.id, slug: paper.slug, status: "skipped", reason: result.reason });
        continue;
      }
      summary.completed += 1;
      summary.items.push({ id: paper.id, slug: paper.slug, status: "done", ...result });
      logEvent("info", "[DONE]", `id=${paper.id} slug=${paper.slug} pages=${result.pages} order=${result.pageOrder}`, result);
    } catch (err) {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      if (err instanceof RateLimitError) {
        const nextRetryIso = new Date(nowMs + err.retryMs).toISOString();
        const pauseRemark = truncate(
          `Paused (429 rate limit): auto-resume after ${nextRetryIso} (attempts unchanged)`,
          480
        );
        if (!await finish({
          ocr_job_status: "pending",
          // DO NOT increment ocr_attempts on 429!
          ocr_error: truncate(err.message, 500),
          ocr_remark: pauseRemark,
          next_retry_at: nextRetryIso,
          ocr_updated_at: nowIso,
        })) { summary.rateLimited = true; break; }

        summary.rateLimited = true;
        summary.items.push({
          id: paper.id,
          slug: paper.slug,
          status: "paused_rate_limit",
          nextRetryAt: nextRetryIso,
          error: truncate(err.message, 200),
        });
        logEvent("warn", "[PAUSE]", `id=${paper.id} 429 rate limit -> next_retry_at=${nextRetryIso} (attempts unchanged)`, {
          error: truncate(err.message, 200),
        });
        break; // Stop batch cleanly; next Cron cycle resumes automatically
      }

      const nextAttempts = Number(paper.ocr_attempts || 0) + 1;
      const errMsg = truncate(err?.message || err, 500);

      if (nextAttempts < cfg.maxAttempts) {
        const nextRetryIso = new Date(nowMs + DEFAULT_RETRY_DELAY_MS).toISOString();
        if (!await finish({
          ocr_job_status: "pending",
          ocr_attempts: nextAttempts,
          ocr_error: errMsg,
          ocr_remark: truncate(`Retry ${nextAttempts}/${cfg.maxAttempts} scheduled (+5m): ${errMsg}`, 480),
          next_retry_at: nextRetryIso,
          ocr_updated_at: nowIso,
        })) continue;

        summary.retried += 1;
        summary.items.push({
          id: paper.id,
          slug: paper.slug,
          status: "retry_scheduled",
          attempts: nextAttempts,
          nextRetryAt: nextRetryIso,
          error: errMsg,
        });
        logEvent("warn", "[RETRY]", `id=${paper.id} attempt=${nextAttempts}/${cfg.maxAttempts} -> +5m retry | ${errMsg}`);
      } else {
        if (!await finish({
          ocr_job_status: "failed",
          ocr_attempts: nextAttempts,
          ocr_error: errMsg,
          ocr_remark: truncate(`Failed (${nextAttempts}/${cfg.maxAttempts}): ${errMsg}`, 480),
          next_retry_at: null,
          ocr_updated_at: nowIso,
        })) continue;

        summary.failed += 1;
        summary.items.push({
          id: paper.id,
          slug: paper.slug,
          status: "failed",
          attempts: nextAttempts,
          error: errMsg,
        });
        logEvent("error", "[SKIP/FAILED]", `id=${paper.id} attempt=${nextAttempts}/${cfg.maxAttempts} -> marked failed | ${errMsg}`);
      }
    }
  }

  // Optional Worker secret. Never queue a build on idle polls or lost claims.
  if (summary.completed && env.PAGES_DEPLOY_HOOK) {
    try {
      const remaining = await fetchDuePendingPapers(cfg);
      if (!remaining.length) {
        summary.rebuild = await requestPagesBuild(env, "ocr");
        if (summary.rebuild !== "queued") logEvent("warn", "[REBUILD]", "Check the Pages build status.");
      }
    } catch {
      summary.rebuild = "unconfirmed";
      logEvent("warn", "[REBUILD]", "Check Pages build status. Saved OCR remains intact.");
    }
  }

  logEvent("info", "[END]", `completed=${summary.completed} retried=${summary.retried} failed=${summary.failed} rateLimited=${summary.rateLimited}`, {
    triggerSource,
  });

  return summary;
}

async function fetchAdminQueueStatus(cfg) {
  const [counts, recent] = await Promise.all([
    supabaseFetch(cfg, "/rest/v1/v_ocr_queue_summary?select=*").catch(() => null),
    supabaseFetch(
      cfg,
      "/rest/v1/question_papers" +
        "?select=id,slug,title,ocr_job_status,ocr_attempts,ocr_remark,ocr_error,ocr_model_used,ocr_tokens_total,next_retry_at,ocr_updated_at" +
        "&status=eq.approved" +
        "&order=ocr_updated_at.desc.nullslast" +
        "&limit=25"
    ),
  ]);
  return { ok: true, summary: counts, recent: recent || [] };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      runOcrBatch(env, `cron:${event.cron}`).catch((err) => {
        logEvent("error", "[CRON_ERROR]", String(err?.message || err));
      })
    );
  },

  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      const cfg = getConfig(env);
      return jsonResponse(200, {
        ok: true,
        worker: "mpc-ocr-cron-worker",
        primaryModel: cfg.primaryModel,
        secondaryModel: cfg.secondaryModel,
        batchSize: cfg.batchSize,
        maxAttempts: cfg.maxAttempts,
        paceDelayMs: cfg.paceDelayMs,
        configured: {
          supabaseUrl: Boolean(cfg.supabaseUrl),
          serviceRoleKey: Boolean(cfg.serviceKey),
          ocrApiKey: Boolean(cfg.ocrApiKey),
          openRouterApiKey: Boolean(cfg.openRouterApiKey),
          cronSecret: Boolean((env.CRON_SECRET || "").trim()),
          r2Binding: Boolean(env.MPC_PAPERS),
        },
      });
    }

    if ((url.pathname === "/run-now" && request.method === "POST") || (url.pathname === "/status" && request.method === "GET")) {
      const expectedSecret = String(env.CRON_SECRET || "").trim();
      if (!expectedSecret) {
        return jsonResponse(503, { ok: false, error: "CRON_SECRET is not configured on this Worker." });
      }
      const provided = extractSecretFromRequest(request);
      const valid = await timingSafeEquals(provided, expectedSecret);
      if (!valid) {
        return jsonResponse(401, { ok: false, error: "Unauthorized: invalid or missing CRON_SECRET." });
      }

      if (url.pathname === "/status") {
        const cfg = getConfig(env);
        if (!cfg.supabaseUrl || !cfg.serviceKey) {
          return jsonResponse(503, { ok: false, error: "Supabase config missing." });
        }
        return jsonResponse(200, await fetchAdminQueueStatus(cfg));
      }

      const result = await runOcrBatch(env, "manual:/run-now");
      return jsonResponse(result.ok ? 200 : 500, result);
    }

    return jsonResponse(404, { ok: false, error: "Not found" });
  },
};
