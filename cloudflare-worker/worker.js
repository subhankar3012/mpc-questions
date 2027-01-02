import { elasticSearch } from './elastic.mjs'
import { adminAccess } from './admin-access.mjs'
import { tick } from './admin-updates.mjs'
import { paperDocument, nav, guides, footer, hub } from './paper-page.mjs'
import { requestPagesBuild } from './publishing-events.mjs'
/**
 * MPC Questions v2: Hardened Cloudflare Edge Worker
 * - Public R2 upload endpoints (Turnstile fail-closed + file magic bytes)
 * - Admin R2 upload & delete endpoints (verified Supabase JWT + is_admin RPC)
 * - Server-side Gemini Vision OCR proxy: POST /api/ocr (admin JWT required)
 * - Edge Bot Renderer (Vary: User-Agent) for /, /questions, /questions/:slug, /syllabus/:slug
 * - Dynamic 15-min cached /sitemap.xml & /llms.txt + IndexNow webhook /api/webhooks/paper-approved
 */

const PROD_ALLOWED_ORIGINS = [
  "https://mpcquestions.com",
  "https://www.mpcquestions.com",
  "https://mpc-questions.pages.dev",
];

const LOCAL_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:8787",
];

const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024;
const MAX_SYLLABUS_PDF_BYTES = 15 * 1024 * 1024;
const MAX_PAPER_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PAGES_PER_PAPER = 12;
const EDGE_CACHE_TTL_SECONDS = 3600;
const EDGE_CDN_SMAXAGE_SECONDS = 86400;
const SITEMAP_CHUNK_SIZE = 500;
const SITEMAP_KV_KEY = "edge:cache:sitemap_index_xml";
const SITEMAP_STATIC_KV_KEY = "edge:cache:sitemap_static_xml";
const SITEMAP_SYLLABUS_KV_KEY = "edge:cache:sitemap_syllabus_xml";
const SITEMAP_QUESTIONS_KV_PREFIX = "edge:cache:sitemap_questions_";
const LLMS_KV_KEY = "edge:cache:llms_txt";
const LLMS_FULL_KV_KEY = "edge:cache:llms_full_txt";
const RSS_KV_KEY = "edge:cache:rss_xml";
const ALLOWED_DELETE_PREFIXES = ["question-papers/", "papers/", "syllabus/", "syllabi/", "notices/", "docs/"];
const BOT_USER_AGENT_RE =
  /(Googlebot|Bingbot|GPTBot|OAI-SearchBot|PerplexityBot|ClaudeBot|Applebot)/i;

const memoryRateLimits = new Map();

function jsonResponse(cors, status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
  });
}

function jsonError(cors, status, code, message) {
  return jsonResponse(cors, status, { success: false, code, error: message, message });
}

function getCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed =
    env?.ENVIRONMENT === "local"
      ? [...PROD_ALLOWED_ORIGINS, ...LOCAL_ALLOWED_ORIGINS, env.LOCAL_ADMIN_ORIGIN].filter(Boolean)
      : PROD_ALLOWED_ORIGINS;
  const allowOrigin = allowed.includes(origin) ? origin : PROD_ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Paper-Id, X-Page-Number, X-Storage-Key, X-Turnstile-Token, X-Webhook-Secret, X-Client-Action",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "127.0.0.1"
  );
}

function hasPolyglotOrScriptPayload(buffer) {
  const bytes = new Uint8Array(buffer);
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 65536)));
  const tailStart = Math.max(0, bytes.length - 16384);
  const tail = tailStart > 0 ? new TextDecoder("latin1").decode(bytes.subarray(tailStart)) : "";
  const sample = `${head}\n${tail}`;
  return /<script\b|<\?php|<!doctype\s+html\b|<html\b|<svg\b|\bonerror\s*=|\bonload\s*=/i.test(sample);
}
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripUnsafeTagsForCrawler(html) {
  return String(html ?? "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<(iframe|object|embed|svg|math|form|input|button)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(?:href|src)\s*=\s*["']\s*(?:javascript:|data:text\/html)[^"']*["']/gi, 'href="#"');
}

function validateFileMagicBytes(buffer) {
  const bytes = new Uint8Array(buffer.slice(0, 16));
  if (bytes.length < 4) return { valid: false, format: null };

  // PDF: %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { valid: true, format: "pdf", mime: "application/pdf" };
  }
  if (bytes.length < 12) return { valid: false, format: null };

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, format: "jpeg", mime: "image/jpeg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, format: "png", mime: "image/png" };
  }
  // WebP: RIFF .... WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, format: "webp", mime: "image/webp" };
  }
  return { valid: false, format: null };
}

function base64UrlToUint8Array(b64url) {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function getSupabaseConfig(env) {
  const supabaseUrl = (env.SUPABASE_URL || "").replace(/\/+$/, "");
  const anonKey = env.SUPABASE_ANON_KEY || "";
  if (!supabaseUrl || !anonKey) {
    throw new Error("Worker missing SUPABASE_URL or SUPABASE_ANON_KEY binding.");
  }
  return { supabaseUrl, anonKey };
}

async function fetchSupabaseJson(env, pathWithQuery, bearerToken) {
  const { supabaseUrl, anonKey } = getSupabaseConfig(env);
  const res = await fetch(`${supabaseUrl}${pathWithQuery}`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${bearerToken || anonKey}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Supabase ${res.status}: ${txt}`);
  }
  return res.json();
}

/**
 * Verifies caller Supabase JWT signature (HS256 via SUPABASE_JWT_SECRET when configured)
 * and checks authoritative administrator privileges via `/auth/v1/user` + `/rest/v1/rpc/is_admin`.
 */
async function verifyAdminJwt(request, env, allowBridge = false) {
  const uploadSecret = String(request.headers.get("X-Upload-Secret") || "").trim();
  const expectedSecret = String(env.BRIDGE_UPLOAD_SECRET || "").trim();
  if (allowBridge && uploadSecret && expectedSecret) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(expectedSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode("mpc-bridge-upload"));
    const candidateSig = await crypto.subtle.sign(
      "HMAC",
      await crypto.subtle.importKey("raw", enc.encode(uploadSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]),
      enc.encode("mpc-bridge-upload")
    );
    const a = new Uint8Array(sig);
    const b = new Uint8Array(candidateSig);
    let diff = a.length ^ b.length;
    for (let i = 0; i < a.length && i < b.length; i++) diff |= a[i] ^ b[i];
    if (diff === 0) {
      return { ok: true, userId: "bridge", email: null, token: null };
    }
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Invalid X-Upload-Secret." };
  }

  const authHeader = request.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Bearer JWT authorization required." };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, status: 401, code: "INVALID_TOKEN", message: "Malformed JWT token." };
  }

  let header;
  let claims;
  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[1])));
  } catch {
    return { ok: false, status: 401, code: "INVALID_TOKEN", message: "Unable to decode JWT." };
  }

  if (!Number.isSafeInteger(claims.exp) || Math.floor(Date.now() / 1000) >= claims.exp) {
    return { ok: false, status: 401, code: "TOKEN_EXPIRED", message: "Session token expired." };
  }

  if (claims.role === "anon" || !claims.sub) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Authenticated admin session required." };
  }

  // Cryptographic HMAC signature verification when SUPABASE_JWT_SECRET is configured (skip legacy Phase 0 local demo secret)
  const jwtSecret = (env.SUPABASE_JWT_SECRET || "").trim();
  if (jwtSecret && !jwtSecret.startsWith("super-secret-jwt-token")) {
    if (header.alg !== "HS256") {
      return { ok: false, status: 401, code: "INVALID_TOKEN", message: "Unsupported JWT algorithm." };
    }
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(jwtSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const sigOk = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToUint8Array(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    );
    if (!sigOk) {
      return { ok: false, status: 401, code: "INVALID_SIGNATURE", message: "Invalid JWT signature." };
    }
  }

  // Verify live token validity + active admin row via Supabase Auth & is_admin() RPC
  let supabaseUrl;
  let anonKey;
  try {
    ({ supabaseUrl, anonKey } = getSupabaseConfig(env));
  } catch (err) {
    return { ok: false, status: 503, code: "SERVICE_UNAVAILABLE", message: err.message };
  }

  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) {
    return { ok: false, status: 401, code: "UNAUTHORIZED", message: "Invalid or revoked Supabase session." };
  }

  const identity = await userRes.json().catch(() => null);
  if (!identity || identity.id !== claims.sub ||
      !Array.isArray(identity.factors) ||
        identity.factors.some(f => !["verified", "unverified"].includes(f?.status)) ||
      claims.aal !== "aal2" || !Array.isArray(claims.amr) || !claims.amr.some(a=>a?.method==="totp") ||
      !identity.factors.some(f => f.status === "verified" && f.factor_type === "totp")) {
    return { ok: false, status: 403, code: "MFA_REQUIRED", message: "Verify your admin session and retry." };
  }

  const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ lookup_uid: claims.sub }),
  });
  if (!rpcRes.ok) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Administrator verification failed." };
  }
  const isAdmin = await rpcRes.json();
  if (isAdmin !== true) {
    return { ok: false, status: 403, code: "FORBIDDEN", message: "Administrator role required." };
  }

  return { ok: true, userId: claims.sub, email: claims.email || null, token };
}

function rateLimitHeaders(rl) {
  if (!rl) return {};
  const headers = {
    "X-RateLimit-Limit": String(rl.limit || 0),
    "X-RateLimit-Remaining": String(rl.remaining ?? 0),
    "X-RateLimit-Reset": String(rl.resetIn ?? 0),
  };
  if (rl.allowed === false) {
    headers["Retry-After"] = String(Math.max(1, rl.resetIn ?? 60));
  }
  return headers;
}

async function checkRateLimit(env, clientIp, action, limit, windowSeconds) {
  const kv = env.RATE_LIMIT_KV;
  const now = Math.floor(Date.now() / 1000);
  const key = `rl:${action}:${clientIp}`;

  if (kv) {
    try {
      const raw = await kv.get(key);
      const parsed = raw ? JSON.parse(raw) : { count: 0, expiresAt: now + windowSeconds };
      if (now > parsed.expiresAt) {
        parsed.count = 0;
        parsed.expiresAt = now + windowSeconds;
      }
      if (parsed.count >= limit) {
        return { allowed: false, limit, remaining: 0, resetIn: Math.max(1, parsed.expiresAt - now) };
      }
      parsed.count += 1;
      const ttl = Math.max(60, parsed.expiresAt - now);
      await kv.put(key, JSON.stringify(parsed), { expirationTtl: ttl });
      return { allowed: true, limit, remaining: limit - parsed.count, resetIn: parsed.expiresAt - now };
    } catch {
      // Fallback to in-memory limiter if KV throws
    }
  }

  const memKey = `${action}:${clientIp}`;
  const existing = memoryRateLimits.get(memKey) || { count: 0, expires: now + windowSeconds };
  if (now > existing.expires) {
    existing.count = 0;
    existing.expires = now + windowSeconds;
  }
  if (existing.count >= limit) {
    return { allowed: false, limit, remaining: 0, resetIn: existing.expires - now };
  }
  existing.count += 1;
  memoryRateLimits.set(memKey, existing);
  return { allowed: true, limit, remaining: limit - existing.count, resetIn: existing.expires - now };
}

const verifiedTurnstileCache = new Map();

async function verifyTurnstileFailClosed(env, token, remoteIp) {
  const secretKey = (env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secretKey) {
    return { success: false, status: 503, code: "CONFIG_ERROR", error: "TURNSTILE_SECRET_KEY is not configured." };
  }
  if (!token) {
    return { success: false, status: 401, code: "TURNSTILE_REQUIRED", error: "Turnstile verification token required." };
  }

  // In local isolated development using Cloudflare's official dummy test secret, accept ONLY the official dummy token
  if (
    env.ENVIRONMENT === "local" &&
    secretKey === "1x0000000000000000000000000000000AA"
  ) {
    if (token.startsWith("XXXX.DUMMY.TOKEN")) {
      return { success: true };
    }
    return {
      success: false,
      status: 403,
      code: "TURNSTILE_FAILED",
      error: "Human verification failed (invalid local Turnstile token).",
    };
  }

  // Allow multi-page uploads (Pages 2..12) and retries within 5 minutes using the same already-verified token + IP
  const cacheHash = await sha256Hex(`${token}|${remoteIp || ""}`);
  const kvKey = `turnstile_ok:${cacheHash}`;
  const memExp = verifiedTurnstileCache.get(cacheHash);
  if (memExp && memExp > Date.now()) {
    return { success: true };
  }
  const kvStore = env.RATE_LIMIT_KV || env.MPC_KV;
  if (kvStore) {
    try {
      const kvHit = await kvStore.get(kvKey);
      if (kvHit === "1") {
        verifiedTurnstileCache.set(cacheHash, Date.now() + 300_000);
        return { success: true };
      }
    } catch {
      // Ignore KV read error and proceed to live siteverify
    }
  }

  try {
    const form = new URLSearchParams();
    form.append("secret", secretKey);
    form.append("response", token);
    if (remoteIp) form.append("remoteip", remoteIp);

    const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    const data = await resp.json();
    if (!data?.success) {
      return {
        success: false,
        status: 403,
        code: "TURNSTILE_FAILED",
        error: "Human verification failed.",
      };
    }

    // Cache successful verification for 5 minutes so remaining pages in the same batch don't fail with timeout-or-duplicate
    verifiedTurnstileCache.set(cacheHash, Date.now() + 300_000);
    if (verifiedTurnstileCache.size > 500) {
      const now = Date.now();
      for (const [k, exp] of verifiedTurnstileCache.entries()) {
        if (exp <= now) verifiedTurnstileCache.delete(k);
      }
    }
    if (kvStore) {
      try {
        await kvStore.put(kvKey, "1", { expirationTtl: 300 });
      } catch {
        // Ignore KV write error
      }
    }

    return { success: true };
  } catch {
    return {
      success: false,
      status: 502,
      code: "TURNSTILE_UNREACHABLE",
      error: "Turnstile verification endpoint unreachable.",
    };
  }
}

async function pingSupabase(env) {
  const start = Date.now();
  try {
    const { supabaseUrl, anonKey } = getSupabaseConfig(env);
    const res = await fetch(`${supabaseUrl}/rest/v1/departments?select=id&limit=1`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    });
    return { healthy: res.ok, status: res.status, latencyMs: Date.now() - start };
  } catch (err) {
    return { healthy: false, status: 0, latencyMs: Date.now() - start, error: String(err) };
  }
}

function resolveUploadStorageKey({ pathname, paperId, pageNumberHeader, customStorageKey }) {
  if (
    !paperId ||
    paperId.includes("..") ||
    paperId.includes("/") ||
    paperId.includes("\\") ||
    !/^[a-zA-Z0-9_-]+$/.test(paperId)
  ) {
    return { error: "Invalid X-Paper-Id format." };
  }

  const isAdminRoute = pathname === "/upload/admin";
  const isSyllabusRoute = pathname === "/upload/syllabus" || pathname === "/api/upload/syllabus";

  if (customStorageKey) {
    if (
      customStorageKey.includes("..") ||
      customStorageKey.includes("\\") ||
      customStorageKey.startsWith("/") ||
      /\.(svg|html?|xhtml|js|mjs|php|phtml|exe|dll|bat|cmd|sh|zip|jar)(\.|$)/i.test(customStorageKey)
    ) {
      return { error: "Unsafe or unsupported X-Storage-Key rejected." };
    }
    if (isAdminRoute) {
      const okPrefix = ALLOWED_DELETE_PREFIXES.some((prefix) => customStorageKey.startsWith(prefix));
      return okPrefix ? { storageKey: customStorageKey } : { error: "Unsupported admin storage prefix." };
    }
    if (isSyllabusRoute) {
      return /^(syllabi|syllabus)\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.pdf$/i.test(customStorageKey)
        ? { storageKey: customStorageKey }
        : { error: "Syllabus uploads must use syllabi/{id}/{name}.pdf." };
    }
    const safePublicPaperRe = new RegExp(
      `^(question-papers|papers)/${paperId}/page-(0[1-9]|1[0-2])\\.webp$`
    );
    return safePublicPaperRe.test(customStorageKey)
      ? { storageKey: customStorageKey }
      : { error: "Public uploads must use question-papers/{id}/page-01..12.webp." };
  }

  if (isSyllabusRoute) {
    return { storageKey: `syllabi/${paperId}/syllabus.pdf` };
  }

  const pageNumber = parseInt(pageNumberHeader || "", 10);
  if (Number.isNaN(pageNumber) || pageNumber < 1 || pageNumber > MAX_PAGES_PER_PAPER) {
    return { error: `X-Page-Number must be between 1 and ${MAX_PAGES_PER_PAPER}.` };
  }
  const padded = String(pageNumber).padStart(2, "0");
  return { storageKey: `question-papers/${paperId}/page-${padded}.webp` };
}

async function handleUpload(request, env, cors, clientIp, pathname) {
  const isSyllabusRoute = pathname === "/upload/syllabus" || pathname === "/api/upload/syllabus";
  const rl = await checkRateLimit(
    env,
    clientIp,
    isSyllabusRoute ? "upload_syllabus" : "upload_files",
    isSyllabusRoute ? 5 : 60,
    900
  );
  if (!rl.allowed) {
    return jsonResponse(
      cors,
      429,
      { success: false, code: "RATE_LIMITED", error: `Rate limit exceeded. Retry in ${rl.resetIn}s.` },
      rateLimitHeaders(rl)
    );
  }

  const maxAllowedBytes =
    pathname === "/upload/paper-page"
      ? MAX_PAPER_IMAGE_BYTES
      : isSyllabusRoute
      ? MAX_SYLLABUS_PDF_BYTES
      : MAX_IMAGE_SIZE_BYTES;

  const contentLengthHeader = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLengthHeader) && contentLengthHeader > maxAllowedBytes) {
    const mb = Math.round(maxAllowedBytes / (1024 * 1024));
    return jsonError(cors, 413, "FILE_TOO_LARGE", `Upload exceeds maximum allowed ${mb}MB limit.`);
  }

  if (pathname === "/upload/admin") {
    const auth = await verifyAdminJwt(request, env, true);
    if (!auth.ok) return jsonError(cors, auth.status, auth.code, auth.message);
  } else {
    const tv = await verifyTurnstileFailClosed(env, request.headers.get("X-Turnstile-Token"), clientIp);
    if (!tv.success) return jsonError(cors, tv.status, tv.code, tv.error);
  }

  const paperId = request.headers.get("X-Paper-Id") || "";
  const pageNumberHeader = request.headers.get("X-Page-Number");
  const customStorageKey = request.headers.get("X-Storage-Key");

  const resolved = resolveUploadStorageKey({ pathname, paperId, pageNumberHeader, customStorageKey });
  if (resolved.error) return jsonError(cors, 400, "VALIDATION_ERROR", resolved.error);

  const bodyBuffer = await request.arrayBuffer();
  if (bodyBuffer.byteLength === 0) return jsonError(cors, 400, "FILE_INVALID", "Empty upload body.");
  if (bodyBuffer.byteLength > maxAllowedBytes) {
    const mb = Math.round(maxAllowedBytes / (1024 * 1024));
    return jsonError(cors, 413, "FILE_TOO_LARGE", `Upload exceeds maximum allowed ${mb}MB limit.`);
  }

  const magic = validateFileMagicBytes(bodyBuffer);
  if (!magic.valid) {
    return jsonError(cors, 400, "FILE_INVALID", "Unsupported magic bytes: only WebP, PNG, JPEG, or PDF allowed.");
  }

  if (hasPolyglotOrScriptPayload(bodyBuffer)) {
    return jsonError(cors, 400, "FILE_INVALID", "Potentially malicious embedded script or markup rejected.");
  }

  const isPdfTarget = resolved.storageKey.endsWith(".pdf");
  if (isPdfTarget && magic.format !== "pdf") {
    return jsonError(cors, 400, "FILE_INVALID", "PDF storage target requires valid PDF magic bytes.");
  }
  if ((pathname === "/upload/paper-page" || (pathname === "/upload" && !isPdfTarget)) && magic.format !== "webp") {
    return jsonError(cors, 400, "FILE_INVALID", "Question paper pages must be valid WebP images.");
  }

  const bucket = env.MPC_PAPERS || env.BUCKET;
  if (!bucket) return jsonError(cors, 503, "SERVICE_UNAVAILABLE", "R2 storage bucket binding not configured.");

  const scan = isScanKey(resolved.storageKey);
  const stored = await bucket.put(resolved.storageKey, bodyBuffer, {
    ...(scan ? { onlyIf: { etagDoesNotMatch: "*" } } : {}),
    httpMetadata: {
      contentType: magic.mime,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  if (scan && !stored) return jsonError(cors, 409, "SCAN_EXISTS", "Use a fresh scan key.");
  const publicBase = (env.R2_PUBLIC_BASE || env.PUBLIC_BASE_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
  return jsonResponse(cors, 200, {
    success: true,
    storageKey: resolved.storageKey,
    fileSize: bodyBuffer.byteLength,
    format: magic.format,
    publicUrl: `${publicBase}/${resolved.storageKey}`,
  });
}

// Scan keys can be shared across papers and retained in revision history.
function isScanKey(key) {
  return key.startsWith("question-papers/") || key.startsWith("papers/");
}

function retainedScanError(cors) {
  return jsonError(cors, 409, "SCAN_RETAINED", "Scan files are retained for shared papers and revision history.");
}

async function handleDelete(request, env, cors) {
  const auth = await verifyAdminJwt(request, env);
  if (!auth.ok) return jsonError(cors, auth.status, auth.code, auth.message);

  const bucket = env.MPC_PAPERS || env.BUCKET;
  if (!bucket) return jsonError(cors, 503, "SERVICE_UNAVAILABLE", "R2 storage bucket binding not configured.");

  const exactKey = (request.headers.get("X-Storage-Key") || "").trim();
  const paperId = (request.headers.get("X-Paper-Id") || "").trim();

  if (exactKey) {
    if (exactKey.includes("..") || exactKey.includes("\\") || exactKey.startsWith("/")) {
      return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid X-Storage-Key.");
    }
    const allowed = ALLOWED_DELETE_PREFIXES.some((p) => exactKey.startsWith(p));
    if (!allowed) {
      return jsonError(cors, 400, "VALIDATION_ERROR", "Key must live under question-papers/, syllabus/, notices/, or docs/.");
    }
    if (isScanKey(exactKey)) return retainedScanError(cors);
    await bucket.delete(exactKey);
    return jsonResponse(cors, 200, { success: true, deletedCount: 1, keys: [exactKey] });
  }

  if (!paperId || paperId.includes("..") || paperId.includes("\\")) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Valid X-Storage-Key or X-Paper-Id required for cleanup.");
  }

  let prefix = "";
  if (ALLOWED_DELETE_PREFIXES.some((p) => paperId.startsWith(p))) {
    prefix = paperId.endsWith("/") ? paperId : `${paperId}/`;
  } else if (/^[a-zA-Z0-9_-]+$/.test(paperId)) {
    prefix = `question-papers/${paperId}/`;
  } else {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid X-Paper-Id characters.");
  }

  if (isScanKey(prefix)) return retainedScanError(cors);
  const listed = await bucket.list({ prefix });
  const keysToDelete = (listed.objects || []).map((o) => o.key);
  if (keysToDelete.length > 0) {
    await bucket.delete(keysToDelete);
  }
  return jsonResponse(cors, 200, { success: true, deletedCount: keysToDelete.length, keys: keysToDelete });
}

function uint8ArrayToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function handleOcrProxy(request, env, cors, clientIp) {
  const auth = await verifyAdminJwt(request, env);
  if (!auth.ok) return jsonError(cors, auth.status, auth.code, auth.message);

  const rl = await checkRateLimit(env, clientIp, "admin_ocr", 30, 600);
  if (!rl.allowed) return jsonError(cors, 429, "RATE_LIMITED", "OCR rate limit exceeded.");

  const apiKey = (env.GEMINI_API_KEY || "").trim();
  const openRouterKey = (env.OPENROUTER_API_KEY || "").trim();
  if (!apiKey && !openRouterKey) {
    return jsonError(cors, 503, "OCR_UNCONFIGURED", "Server AI OCR keys are not configured.");
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid JSON payload.");
  }

  let base64Data = body.imageBase64 || "";
  let mimeType = body.mimeType || "image/webp";

  if (!base64Data && body.storageKey) {
    const bucket = env.MPC_PAPERS || env.BUCKET;
    if (!bucket) return jsonError(cors, 503, "SERVICE_UNAVAILABLE", "R2 bucket binding unavailable.");
    const obj = await bucket.get(String(body.storageKey));
    if (!obj) return jsonError(cors, 404, "NOT_FOUND", "Scan image not found in R2.");
    const arr = new Uint8Array(await obj.arrayBuffer());
    base64Data = uint8ArrayToBase64(arr);
    mimeType = obj.httpMetadata?.contentType || "image/webp";
  }

  if (!base64Data) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Provide imageBase64 or storageKey.");
  }

  const ocrPrompt =
    body.prompt ||
    `Transcribe all questions verbatim from this MPC Autonomous College examination page into clean semantic HTML (<div class="paper-section"><div class="question-item"><div class="q-meta"><span class="q-num">Q.1</span><span class="q-marks">[10 Marks]</span></div><div class="q-body"><p>...</p></div></div></div>). Preserve formulas in LaTeX ($...$). Return valid JSON with keys {"html": string, "plainText": string}.`;

  // 1. Primary: Gemini Vision models
  if (apiKey) {
    const geminiModels = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.5-flash"];
    for (const model of geminiModels) {
      try {
        const gemRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(30000),
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: ocrPrompt },
                    { inline_data: { mime_type: mimeType, data: base64Data } },
                  ],
                },
              ],
              generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
            }),
          }
        );
        if(gemRes.status===429)return jsonError(cors,429,"QUOTA","OCR quota reached")
        if (!gemRes.ok) continue;
        const gemJson = await gemRes.json();
        if(gemJson?.candidates?.[0]?.finishReason!=="STOP")continue;
        const textOut = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        if (!textOut) continue;
        const parsed = parseJsonObjectSafe(textOut);
        if(!parsed?.html?.trim()||!parsed?.plainText?.trim())continue;
        return jsonResponse(cors, 200, { success: true, model: `gemini:${model}`, result: parsed }, rateLimitHeaders(rl));
      } catch {
        // Try next model or OpenRouter fallback
      }
    }
  }

  // 2. Fallback: OpenRouter Vision
  if (openRouterKey) {
    const orModels = ["google/gemma-4-26b-a4b-it:free", "openrouter/free"];
    for (const model of orModels) {
      try {
        const orRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${openRouterKey}`,
            "Content-Type": "application/json",
            "HTTP-Referer": "https://mpcquestions.com",
            "X-Title": "MPC Questions OCR",
          },
          signal: AbortSignal.timeout(45000),
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: ocrPrompt },
                  { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64Data}` } },
                ],
              },
            ],
            max_tokens: 3000,
            temperature: 0.1,
          }),
        });
        if(orRes.status===429)return jsonError(cors,429,"QUOTA","OCR quota reached")
        if (!orRes.ok) continue;
        const orJson = await orRes.json();
        if(orJson?.choices?.[0]?.finish_reason!=="stop")continue;
        const textOut = orJson?.choices?.[0]?.message?.content || "";
        if (!textOut) continue;
        const parsed = parseJsonObjectSafe(textOut);
        if(!parsed?.html?.trim()||!parsed?.plainText?.trim())continue;
        return jsonResponse(cors, 200, { success: true, model: `openrouter:${model}`, result: parsed }, rateLimitHeaders(rl));
      } catch {
        // Try next fallback
      }
    }
  }

  return jsonError(cors, 502, "OCR_UPSTREAM_ERROR", "All configured OCR providers failed or timed out.");
}

async function sha256Hex(input) {
  const bytes = new TextEncoder().encode(String(input || ""));
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function parseJsonObjectSafe(rawText) {
  const cleaned = String(rawText || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function fetchApprovedCatalog(env) {
  const [papers, departments, syllabi] = await Promise.all([
    fetchSupabaseJson(
      env,
      "/rest/v1/question_papers?select=id,slug,title,subject_name,subject_normalized,ocr_status,paper_code,semester,exam_year,exam_type,department_id,uploaded_by_name,ocr_text,approved_at,created_at&status=eq.approved&order=approved_at.desc.nullslast,created_at.desc"
    ),
    fetchSupabaseJson(env, "/rest/v1/departments?select=id,name,short_name,slug,program_level&is_active=eq.true&order=display_order.asc,name.asc"),
    fetchSupabaseJson(
      env,
      "/rest/v1/public_syllabi?select=id,slug,title,department_id,semester,regulation_year,file_url,description,updated_at&order=regulation_year.desc"
    ),
  ]);
  const deptMap = new Map((departments || []).map((d) => [d.id, d]));
  return {
    papers: (papers || []).map((p) => {
      const dept = deptMap.get(p.department_id);
      return { ...p, course: dept, department: dept };
    }),
    syllabi: (syllabi || []).map((s) => ({ ...s, course: deptMap.get(s.department_id) })),
    courses: departments || [],
    departments: departments || [],
  };
}

function truncateSeoTitle(rawTitle, maxLen = 65) {
  const clean = String(rawTitle || "").replace(/\s+/g, " ").trim();
  if (!clean) return "MPC Questions";
  if (clean.length <= maxLen) return clean;
  const suffix = " | MPC Questions";
  const withoutBrand = clean
    .replace(/\s*[–—-]\s*MPC Autonomous College$/i, "")
    .replace(/\s*\|\s*MPC Questions$/i, "")
    .trim();
  const budget = Math.max(20, maxLen - suffix.length);
  let head = withoutBrand;
  if (head.length > budget) {
    const cut = head.slice(0, budget - 1);
    const lastSpace = cut.lastIndexOf(" ");
    head = (lastSpace > 15 ? cut.slice(0, lastSpace) : cut).trim();
  }
  return `${head}${suffix}`.slice(0, maxLen);
}

function renderBotHtmlDocument({ title, description, canonicalUrl, jsonLd, bodyHtml, robots = "index, follow" }) {
  const ldScript = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replaceAll('<','\\u003c')}</script>`
    : "";
  const safeTitle = truncateSeoTitle(title, 65);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(safeTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="application-name" content="MPC Questions" />
  <meta property="og:site_name" content="MPC Questions" />
  <meta property="og:title" content="${escapeHtml(safeTitle)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta name="robots" content="${escapeHtml(robots)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" type="application/rss+xml" title="MPC Questions Latest Papers" href="https://mpcquestions.com/rss.xml" />
  ${ldScript}
</head>
<body>
  <header>
    <nav aria-label="Primary Navigation">${nav}
      <a href="/">MPC Questions</a> |
      <a href="/questions">Question Papers</a> |
      <a href="/syllabus">Syllabi</a> |
      <a href="/about">About</a>
    </nav>
  </header>
  ${bodyHtml}
  <footer>${footer}
    <p>MPC Questions Archive — Maharaja Purna Chandra (Autonomous) College, Baripada, Odisha.</p>
  </footer>
</body>
</html>`;
}

async function handleBotOrSpaRoute(request, env, url) {
  const ua = request.headers.get("User-Agent") || "";
  const isCrawler = BOT_USER_AGENT_RE.test(ua);
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");

  if (!isCrawler) {
    if (env.ORIGIN_URL) {
      const upstream = await fetch(`${env.ORIGIN_URL.replace(/\/+$/, "")}${url.pathname}${url.search}`, {
        headers: request.headers,
      });
      const resp = new Response(upstream.body, upstream);
      resp.headers.set("Vary", "User-Agent");
      return resp;
    }
    const spaHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>MPC Questions — MPC Autonomous College, Baripada</title></head><body><div id="root"></div></body></html>`;
    return new Response(spaHtml, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        Vary: "User-Agent",
        "X-Edge-Renderer": "spa-shell",
      },
    });
  }

  // Crawler Bot Renderer (Strict status='approved' only)
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (path === "/" || path === "/questions") {
    const { papers, syllabi } = await fetchApprovedCatalog(env);
    const itemsHtml = papers
      .slice(0, path === "/" ? 30 : 100)
      .map(
        (p) =>
          `<li><article><a href="/questions/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a> — <span>${escapeHtml(
            p.course?.short_name || ""
          )} Sem ${escapeHtml(p.semester)} · ${escapeHtml(p.exam_type)} ${escapeHtml(p.exam_year)}</span></article></li>`
      )
      .join("\n");
    const sylLinks = syllabi
      .slice(0, 15)
      .map((s) => `<li><a href="/syllabus/${escapeHtml(s.slug)}">${escapeHtml(s.title)}</a></li>`)
      .join("\n");

    const isHome = path === "/";
    const html = renderBotHtmlDocument({
      title: isHome
        ? "MPC Questions | M.P.C. Autonomous College Papers & Syllabus"
        : "Question Bank | MPC Autonomous College | MPC Questions",
      description: `Browse ${papers.length} approved previous-year question papers and CBCS/NEP syllabi for Maharaja Purna Chandra (Autonomous) College, Baripada.`,
      canonicalUrl: `${siteBase}${path === "/" ? "/" : "/questions"}`,
      jsonLd: isHome
        ? {
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "WebSite",
                "@id": `${siteBase}/#website`,
                url: `${siteBase}/`,
                name: "MPC Questions",
                alternateName: ["MPC Autonomous College Questions", "mpcquestions.com"],
                potentialAction: {
                  "@type": "SearchAction",
                  target: `${siteBase}/questions?q={search_term_string}`,
                  "query-input": "required name=search_term_string",
                },
              },
              {
                "@type": "EducationalOrganization",
                "@id": `${siteBase}/#organization`,
                name: "MPC Questions",
                url: `${siteBase}/`,
                logo: {
                  "@type": "ImageObject",
                  url: `${siteBase}/logo-512.png`,
                  width: 512,
                  height: 512,
                },
                sameAs: ["https://www.instagram.com/mpcquestions/"],
              },
            ],
          }
        : {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Question Bank | MPC Questions",
            url: `${siteBase}/questions`,
            publisher: {
              "@type": "EducationalOrganization",
              name: "MPC Questions",
              url: `${siteBase}/`,
              logo: `${siteBase}/logo-512.png`,
            },
          },
      bodyHtml: `<main>
        <h1>${isHome ? "MPC Autonomous College Previous Year Question Papers" : "Approved question papers"}</h1>
        <p>${papers.length} approved examination papers indexed across MPC Autonomous College departments.</p>
        ${guides}<section><h2>Latest Question Papers</h2><ul>${itemsHtml}</ul></section>
        <section><h2>Official Syllabi</h2><ul>${sylLinks}</ul></section>
      </main>`,
    });
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        Vary: "User-Agent",
        "Cache-Control": "public, max-age=300",
        "X-Edge-Renderer": "bot-html",
      },
    });
  }

  if (path.startsWith("/questions/")) {
    const rawSlug = decodeURIComponent(path.slice("/questions/".length));
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawSlug);
    const filterParam = isUuid
      ? `id=eq.${encodeURIComponent(rawSlug)}`
      : `slug=eq.${encodeURIComponent(rawSlug)}`;

    const rows = await fetchSupabaseJson(
      env,
      `/rest/v1/question_papers?select=id,slug,title,subject_name,subject_normalized,ocr_status,paper_code,semester,exam_year,exam_type,department_id,uploaded_by_name,extracted_questions_html,ocr_text,approved_at,created_at&${filterParam}&status=eq.approved&limit=1`
    );
    const paper = rows?.[0];
    if (!paper) {
      const html404 = renderBotHtmlDocument({
        title: "Question Paper Not Found | MPC Questions",
        description: "The requested approved question paper was not found.",
        canonicalUrl: `${siteBase}${path}`,
        robots: "noindex, nofollow",
        bodyHtml: `<main><h1>404 — Question Paper Not Found</h1><p><a href="/questions">Browse approved question papers</a></p></main>`,
      });
      return new Response(html404, {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8", Vary: "User-Agent" },
      });
    }

    const [courses, images, related, analyses] = await Promise.all([
      fetchSupabaseJson(env, `/rest/v1/departments?select=id,name,short_name,slug,program_level&id=eq.${paper.department_id}&limit=1`),
      fetchSupabaseJson(
        env,
        `/rest/v1/paper_images?select=page_number,storage_key&question_paper_id=eq.${paper.id}&order=page_number.asc`
      ),
      fetchSupabaseJson(
        env,
        `/rest/v1/question_papers?select=slug,title,exam_year,subject_normalized,subject_name,department_id,semester,exam_type&department_id=eq.${paper.department_id}&semester=eq.${paper.semester}&status=eq.approved`
      ),
      fetchSupabaseJson(env,`/rest/v1/paper_analysis?select=overview,exam_pattern,topics,unit_mapping,preparation_notes,status&status=eq.published&paper_id=eq.${paper.id}`).catch(() => []),
    ]);
    const course = courses?.[0];
    const r2Base = (env.R2_PUBLIC_BASE || "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev").replace(/\/+$/, "");
    const html=paperDocument(paper,course,images,related,[],analyses[0],r2Base)
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        Vary: "User-Agent",
        "Cache-Control": "public, max-age=300",
        "X-Edge-Renderer": "bot-html",
      },
    });
  }

  if (path.startsWith("/syllabus/")) {
    const rawSlug = decodeURIComponent(path.slice("/syllabus/".length));
    const rows = await fetchSupabaseJson(
      env,
      `/rest/v1/public_syllabi?select=id,slug,title,department_id,semester,regulation_year,file_url,description,updated_at&slug=eq.${encodeURIComponent(rawSlug)}&limit=1`
    );
    const syl = rows?.[0];
    if (!syl) {
      const html404 = renderBotHtmlDocument({
        title: "Syllabus Not Found | MPC Questions",
        description: "The requested approved syllabus was not found.",
        canonicalUrl: `${siteBase}${path}`,
        robots: "noindex, nofollow",
        bodyHtml: `<main><h1>404 — Syllabus Not Found</h1><p><a href="/syllabus">Browse official syllabi</a></p></main>`,
      });
      return new Response(html404, {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8", Vary: "User-Agent" },
      });
    }

    const courses = await fetchSupabaseJson(env, `/rest/v1/departments?select=name,short_name&id=eq.${syl.department_id}&limit=1`);
    const course = courses?.[0];
    const canonical = `${siteBase}/syllabus/${syl.slug}`;
    const html = renderBotHtmlDocument({
      title: `${course?.short_name || syl.title} Syllabus ${syl.regulation_year} | MPC Questions`,
      description: `Official CBCS/NEP curriculum syllabus for ${course?.name || "MPC Autonomous College"} (${syl.regulation_year}).`,
      canonicalUrl: canonical,
      jsonLd: {
        "@context": "https://schema.org",
        "@type": "Course",
        name: syl.title,
        provider: {
          "@type": "EducationalOrganization",
          name: "Maharaja Purna Chandra (Autonomous) College, Baripada",
        },
        url: canonical,
      },
      bodyHtml: `<main>
        <article>
          <h1>${escapeHtml(syl.title)}</h1>
          <p>Course: ${escapeHtml(course?.name || "")} · Regulation Year: ${escapeHtml(syl.regulation_year)}</p>
          ${syl.file_url ? `<p><a href="${escapeHtml(syl.file_url)}">Download Syllabus PDF</a></p>` : ""}
          <section><pre>${escapeHtml(syl.description || "")}</pre></section>
          <p><a href="/questions">Browse Related Question Papers</a></p>
        </article>
      </main>`,
    });
    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        Vary: "User-Agent",
        "Cache-Control": "public, max-age=300",
        "X-Edge-Renderer": "bot-html",
      },
    });
  }

  return jsonResponse({ "Vary": "User-Agent" }, 404, { error: "Not found" });
}

async function getCachedOrBuildEdgeDoc(env, kvKey, contentType, builder, kvTtlSeconds = EDGE_CDN_SMAXAGE_SECONDS) {
  const cacheHeader = `public, max-age=${EDGE_CACHE_TTL_SECONDS}, s-maxage=${EDGE_CDN_SMAXAGE_SECONDS}`;
  if (env.RATE_LIMIT_KV) {
    const cached = await env.RATE_LIMIT_KV.get(kvKey);
    if (cached) {
      return new Response(cached, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": cacheHeader,
          "X-Edge-Cache": "HIT",
        },
      });
    }
  }

  const body = await builder();
  if (env.RATE_LIMIT_KV) {
    await env.RATE_LIMIT_KV.put(kvKey, body, { expirationTtl: kvTtlSeconds }).catch(() => {});
  }
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": cacheHeader,
      "X-Edge-Cache": "MISS",
    },
  });
}

async function purgeEdgeDiscoveryCaches(env, origin) {
  if (env.RATE_LIMIT_KV) {
    const keys = [
      SITEMAP_KV_KEY,
      SITEMAP_STATIC_KV_KEY,
      SITEMAP_SYLLABUS_KV_KEY,
      LLMS_KV_KEY,
      LLMS_FULL_KV_KEY,
      RSS_KV_KEY,
    ];
    const qList = await env.RATE_LIMIT_KV.list({ prefix: SITEMAP_QUESTIONS_KV_PREFIX }).catch(() => ({ keys: [] }));
    for (const entry of qList?.keys || []) {
      if (entry?.name) keys.push(entry.name);
    }
    await Promise.all(keys.map((k) => env.RATE_LIMIT_KV.delete(k))).catch(() => {});
  }
  if (origin) {
    try {
      await Promise.all([
        caches.default.delete(new Request(`${origin}/sitemap.xml`)),
        caches.default.delete(new Request(`${origin}/sitemap-index.xml`)),
        caches.default.delete(new Request(`${origin}/sitemap-static.xml`)),
        caches.default.delete(new Request(`${origin}/sitemap-syllabus.xml`)),
        caches.default.delete(new Request(`${origin}/sitemap-questions-1.xml`)),
        caches.default.delete(new Request(`${origin}/llms.txt`)),
        caches.default.delete(new Request(`${origin}/llms-full.txt`)),
        caches.default.delete(new Request(`${origin}/rss.xml`)),
      ]);
    } catch {
      // Ignore Cache API availability in bare isolates
    }
  }
}

async function handleSitemapIndexXml(env) {
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
  return getCachedOrBuildEdgeDoc(env, SITEMAP_KV_KEY, "application/xml; charset=utf-8", async () => {
    const papers = await fetchSupabaseJson(
      env,
      "/rest/v1/question_papers?select=id,approved_at,created_at&status=eq.approved&order=approved_at.desc.nullslast,created_at.desc"
    );
    const totalChunks = Math.max(1, Math.ceil((papers?.length || 0) / SITEMAP_CHUNK_SIZE));
    const latestMod = (papers?.[0]?.approved_at || papers?.[0]?.created_at || new Date().toISOString()).slice(0, 10);
    const sitemaps = [
      { loc: `${siteBase}/sitemap-static.xml`, lastmod: latestMod },
      { loc: `${siteBase}/sitemap-syllabus.xml`, lastmod: latestMod },
    ];
    for (let page = 1; page <= totalChunks; page++) {
      sitemaps.push({ loc: `${siteBase}/sitemap-questions-${page}.xml`, lastmod: latestMod });
    }
    return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps
  .map(
    (s) => `  <sitemap>
    <loc>${escapeHtml(s.loc)}</loc>
    <lastmod>${escapeHtml(s.lastmod)}</lastmod>
  </sitemap>`
  )
  .join("\n")}
</sitemapindex>`;
  });
}

async function handleSitemapStaticXml(env) {
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
  return getCachedOrBuildEdgeDoc(env, SITEMAP_STATIC_KV_KEY, "application/xml; charset=utf-8", async () => {
    const hubRows=await fetchSupabaseJson(env,"/rest/v1/question_papers?select=department_id,semester&status=eq.approved")
    const staticUrls = [
      ...[...new Set(["/editorial-policy","/copyright",...hubRows.map(hub)])].map(path=>({loc:siteBase+path,priority:"0.6",changefreq:"weekly"})),
      { loc: `${siteBase}/`, priority: "1.0", changefreq: "daily" },
      { loc: `${siteBase}/questions`, priority: "0.9", changefreq: "daily" },
      { loc: `${siteBase}/syllabus`, priority: "0.8", changefreq: "weekly" },
      { loc: `${siteBase}/about`, priority: "0.5", changefreq: "monthly" },
      { loc: `${siteBase}/articles`, priority: "0.8", changefreq: "weekly" },
      { loc: `${siteBase}/articles/nep-2020-ug-exam-pattern-marks-passing-rules`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/articles/how-to-calculate-sgpa-cgpa-percentage-mpc-college`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/articles/back-paper-improvement-readdition-xerox-rules`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/articles/mpc-college-fee-structure-2027-28-regular-self-financing`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/articles/mpc-college-courses-sanctioned-seat-matrix-2027-28`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/articles/mpc-college-holiday-list-2026-summer-puja-vacation`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/articles/mpc-college-hostel-admission-seat-capacity-gate-timings-mess-rules`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/articles/campus-navigation-library-guide-takhatpur`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/cgpa-calculator`, priority: "0.8", changefreq: "monthly" },
      { loc: `${siteBase}/docs`, priority: "0.7", changefreq: "weekly" },
      { loc: `${siteBase}/docs/official-handbook/programmes-and-seats`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/docs/official-handbook/fee-structure-2027-28`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/docs/official-handbook/ug-nep-2020-regulations`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/docs/official-handbook/pg-rules-and-regulations`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/docs/official-handbook/campus-room-directory`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/docs/official-handbook/holiday-list-2026`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/docs/official-handbook/library-hostel-and-campus-rules`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/docs/official-handbook/history-awards-and-governance`, priority: "0.7", changefreq: "monthly" },
      { loc: `${siteBase}/contact`, priority: "0.4", changefreq: "monthly" },
      { loc: `${siteBase}/privacy`, priority: "0.3", changefreq: "monthly" },
      { loc: `${siteBase}/terms`, priority: "0.3", changefreq: "monthly" },
    ];
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticUrls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;
  });
}

async function handleSitemapSyllabusXml(env) {
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
  return getCachedOrBuildEdgeDoc(env, SITEMAP_SYLLABUS_KV_KEY, "application/xml; charset=utf-8", async () => {
    const syllabi = await fetchSupabaseJson(
      env,
      "/rest/v1/public_syllabi?select=slug,updated_at&order=regulation_year.desc"
    );
    const urls = (syllabi || [])
      .filter((s) => s?.slug)
      .map((s) => ({
        loc: `${siteBase}/syllabus/${s.slug}`,
        lastmod: (s.updated_at || new Date().toISOString()).slice(0, 10),
      }));
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${escapeHtml(u.lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;
  });
}

async function handleSitemapQuestionsChunkXml(env, pageNum) {
  const page = Number(pageNum);
  if (!Number.isInteger(page) || page < 1) {
    return new Response("Invalid sitemap page.", { status: 400 });
  }
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
  const offset = (page - 1) * SITEMAP_CHUNK_SIZE;
  const rows = await fetchSupabaseJson(
    env,
    `/rest/v1/question_papers?select=slug,approved_at,created_at&status=eq.approved&order=approved_at.desc.nullslast,created_at.desc&offset=${offset}&limit=${SITEMAP_CHUNK_SIZE}`
  );
  if (page > 1 && (!rows || rows.length === 0)) {
    return new Response("Sitemap chunk not found.", { status: 404 });
  }
  return getCachedOrBuildEdgeDoc(
    env,
    `${SITEMAP_QUESTIONS_KV_PREFIX}${page}_xml`,
    "application/xml; charset=utf-8",
    async () => {
      const urls = (rows || [])
        .filter((p) => p?.slug)
        .map((p) => ({
          loc: `${siteBase}/questions/${p.slug}`,
          lastmod: (p.approved_at || p.created_at || new Date().toISOString()).slice(0, 10),
        }));
      return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${escapeHtml(u.lastmod)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;
    }
  );
}

async function handleLlmsTxt(env) {
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
  return getCachedOrBuildEdgeDoc(env, LLMS_KV_KEY, "text/markdown; charset=utf-8", async () => {
    const { papers, syllabi, departments } = await fetchApprovedCatalog(env);
    const lines = [
      "# MPC Questions",
      "",
      "> Open student-maintained academic archive of previous-year examination question papers and official CBCS/NEP syllabi for Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada, Odisha.",
      "",
      "## Canonical Pages & Live Feeds",
      `- [Home](${siteBase}/): Programme directory and archive stats (${papers.length} papers, ${departments.length} departments)`,
      `- [Question Bank](${siteBase}/questions): Filterable archive (Department, Semester, Exam Year, Exam Type)`,
      `- [Course Syllabi](${siteBase}/syllabus): ${syllabi.length} official CBCS/NEP syllabi`,
      `- [Student Articles & Guides](${siteBase}/articles): NEP-2020 exam pattern, SGPA/CGPA formula, 2027-28 fees, 68 courses, holidays, hostels & campus rooms`,
      `- [CGPA & SGPA Calculator](${siteBase}/cgpa-calculator): Official (CGPA - 0.50) x 10 calculator and 10-point grading table`,
      `- [Official College Docs](${siteBase}/docs): Structured 2027-28 MPC Autonomous College Handbook`,
      `- [Full Latest Papers Catalog](${siteBase}/llms-full.txt): Markdown feed of latest 100 papers & syllabi with OCR topic previews`,
      `- [RSS 2.0 Feed](${siteBase}/rss.xml): Latest 50 approved papers and syllabi`,
      `- [Sitemap Index](${siteBase}/sitemap-index.xml): Split canonical XML sitemaps`,
      "",
      `## Official Departments (${departments.length})`,
      ...departments.map((d) => `- ${d.name} (${d.program_level})`),
      "",
    ];
    return lines.join("\n");
  });
}

async function handleLlmsFullTxt(env) {
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
  return getCachedOrBuildEdgeDoc(env, LLMS_FULL_KV_KEY, "text/markdown; charset=utf-8", async () => {
    const { papers, syllabi, departments } = await fetchApprovedCatalog(env);
    const latestPapers = papers.slice(0, 100);
    const lines = [
      "# MPC Questions — Full Academic Discovery Catalog",
      "",
      `> Institution: Maharaja Purna Chandra (Autonomous) College, Baripada | Updated: ${new Date().toISOString()}`,
      `> Total Indexed: ${papers.length} approved question papers, ${syllabi.length} syllabi, ${departments.length} programmes`,
      "",
      "## Latest 100 Approved Question Papers",
      "",
      ...latestPapers.map((p) => {
        const preview = String(p.ocr_text || "").replace(/\s+/g, " ").trim().slice(0, 160);
        const deptLabel = p.course?.short_name || p.course?.name || "MPC";
        const codePart = p.paper_code ? ` · Code: ${p.paper_code}` : "";
        return `- **${p.title}**\n  - URL: ${siteBase}/questions/${p.slug}\n  - Metadata: ${deptLabel} | Sem ${p.semester} | ${p.exam_type} | ${p.exam_year}${codePart}${preview ? `\n  - Preview: ${preview}...` : ""}`;
      }),
      "",
      `## Approved Course Syllabi (${syllabi.length})`,
      "",
      ...syllabi.map(
        (s) =>
          `- [${s.title}](${siteBase}/syllabus/${s.slug}) — ${s.course?.short_name || "MPC"} (${s.regulation_year})`
      ),
      "",
    ];
    return lines.join("\n");
  });
}

async function handleRssXml(env) {
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
  return getCachedOrBuildEdgeDoc(env, RSS_KV_KEY, "application/rss+xml; charset=utf-8", async () => {
    const { papers, syllabi } = await fetchApprovedCatalog(env);
    const combined = [
      ...papers.map((p) => ({
        title: p.title,
        link: `${siteBase}/questions/${p.slug}`,
        guid: `${siteBase}/questions/${p.slug}`,
        pubDate: new Date(p.approved_at || p.created_at || Date.now()).toUTCString(),
        ts: new Date(p.approved_at || p.created_at || 0).getTime(),
        category: `${p.course?.short_name || "MPC"} · ${p.exam_type}`,
        description: `${p.subject_name} (${p.paper_code || p.exam_type}) ${p.exam_year} — Sem ${p.semester}, MPC Autonomous College, Baripada.`,
      })),
      ...syllabi.map((s) => ({
        title: s.title,
        link: `${siteBase}/syllabus/${s.slug}`,
        guid: `${siteBase}/syllabus/${s.slug}`,
        pubDate: new Date(s.updated_at || Date.now()).toUTCString(),
        ts: new Date(s.updated_at || 0).getTime(),
        category: `${s.course?.short_name || "MPC"} · Syllabus`,
        description: s.description || `Official ${s.regulation_year} syllabus for ${s.course?.name || "MPC Autonomous College"}.`,
      })),
    ]
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 50);

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>MPC Questions — Latest Papers &amp; Syllabi</title>
    <link>${escapeHtml(siteBase)}/</link>
    <description>Latest approved previous-year question papers and official CBCS/NEP syllabi for M.P.C. Autonomous College, Baripada.</description>
    <language>en-in</language>
    <atom:link href="${escapeHtml(siteBase)}/rss.xml" rel="self" type="application/rss+xml" />
${combined
  .map(
    (item) => `    <item>
      <title>${escapeHtml(item.title)}</title>
      <link>${escapeHtml(item.link)}</link>
      <guid isPermaLink="true">${escapeHtml(item.guid)}</guid>
      <pubDate>${escapeHtml(item.pubDate)}</pubDate>
      <category>${escapeHtml(item.category)}</category>
      <description>${escapeHtml(item.description)}</description>
    </item>`
  )
  .join("\n")}
  </channel>
</rss>`;
  });
}

async function handlePaperApprovedWebhook(request, env, cors) {
  const webhookHeader = request.headers.get("X-Webhook-Secret");
  const hasWebhookSecret = env.WEBHOOK_SECRET && webhookHeader && webhookHeader === env.WEBHOOK_SECRET;
  if (!hasWebhookSecret) {
    const auth = await verifyAdminJwt(request, env);
    if (!auth.ok) return jsonError(cors, auth.status, auth.code, auth.message);
  }

  const body = await request.json().catch(() => ({}));
  if(body.rebuild && env.ENVIRONMENT!=="local"){
    if(!env.PAGES_DEPLOY_HOOK)return jsonError(cors,503,"HOOK_MISSING","Rebuild not configured")
    const outcome=await requestPagesBuild(env,'admin')
    if(outcome!=='queued')return jsonError(cors,502,"HOOK_FAILED","Rebuild "+outcome)
  }
  const slug = String(body.slug || "").trim();
  const itemType = String(body.type || "paper").trim() === "syllabus" ? "syllabus" : "questions";
  const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");

  const reqUrl = new URL(request.url);
  await purgeEdgeDiscoveryCaches(env, reqUrl.origin);

  const host = new URL(siteBase).host;
  const key = (env.INDEXNOW_KEY || "4eae9fc0d023896d04f4dd5215f12a60").trim();
  const urlList = [`${siteBase}/`, `${siteBase}/${itemType === "syllabus" ? "syllabus" : "questions"}`];
  if (slug) urlList.unshift(`${siteBase}/${itemType}/${slug}`);

  const indexNowPayload = {
    host,
    key,
    keyLocation: `${siteBase}/${key}.txt`,
    urlList,
  };

  if (env.ENVIRONMENT === "local") {
    console.log("[IndexNow][LOCAL_LOG]", JSON.stringify(indexNowPayload));
    return jsonResponse(cors, 200, {
      success: true,
      mode: "local",
      purged: ["sitemap-index.xml", "sitemap-static.xml", "sitemap-syllabus.xml", "sitemap-questions-*.xml", "llms.txt", "llms-full.txt", "rss.xml"],
      indexNowDispatched: false,
      indexNowLogged: true,
      payload: indexNowPayload,
    });
  }

  const pingRes = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(indexNowPayload),
  });

  return jsonResponse(cors, 200, {
    success: true,
    mode: env.ENVIRONMENT || "production",
    purged: ["sitemap-index.xml", "sitemap-static.xml", "sitemap-syllabus.xml", "sitemap-questions-*.xml", "llms.txt", "llms-full.txt", "rss.xml"],
    indexNowDispatched: pingRes.ok,
    indexNowStatus: pingRes.status,
    payload: indexNowPayload,
  });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_ISSUE_TYPES = [
  "Page missing",
  "Blurry page",
  "Wrong question paper",
  "Wrong course/semester",
  "Wrong year/exam type",
  "Download problem",
  "Other",
];

function getServiceSupabaseConfig(env) {
  const { supabaseUrl, anonKey } = getSupabaseConfig(env);
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return { supabaseUrl, anonKey, serviceKey };
}

function guessMimeFromKey(key) {
  const lower = String(key || "").toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "image/webp";
}

async function handleHealth(env, cors) {
  const ping = await pingSupabase(env);
  const bucket = env.MPC_PAPERS || env.BUCKET;
  const kv = env.RATE_LIMIT_KV;
  let lastCron = null;
  if (kv) {
    try {
      const raw = await kv.get("health:last_cron");
      if (raw) lastCron = JSON.parse(raw);
    } catch {}
  }

  const aiProviders = {
    gemini: Boolean((env.GEMINI_API_KEY || "").trim()),
    openrouter: Boolean((env.OPENROUTER_API_KEY || "").trim()),
  };

  const healthy = Boolean(ping.healthy && bucket);
  return jsonResponse(cors, healthy ? 200 : 503, {
    status: healthy ? "ok" : "degraded",
    service: "mpc-questions-v2-edge",
    environment: env.ENVIRONMENT || "production",
    r2: Boolean(bucket),
    kv: Boolean(kv),
    supabase: ping,
    aiProviders,
    turnstileConfigured: Boolean((env.TURNSTILE_SECRET_KEY || "").trim()),
    lastCronHealthCheck: lastCron,
    timestamp: new Date().toISOString(),
    version: "2.2.0-v2",
  });
}

async function handlePublicContact(request, env, cors, clientIp) {
  const rl = await checkRateLimit(env, clientIp, "public_contact", 5, 900);
  if (!rl.allowed) {
    return jsonResponse(
      cors,
      429,
      { success: false, code: "RATE_LIMITED", error: `Too many requests. Retry in ${rl.resetIn}s.` },
      rateLimitHeaders(rl)
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid JSON payload.");
  }

  const tv = await verifyTurnstileFailClosed(env, body.turnstileToken, clientIp);
  if (!tv.success) {
    return jsonResponse(cors, tv.status, { success: false, code: tv.code, error: tv.error }, rateLimitHeaders(rl));
  }

  const cleanName = String(body.name || "").trim().slice(0, 100);
  const cleanEmail = String(body.email || "").trim().slice(0, 150);
  const cleanReason = String(body.reason || "feedback").trim().slice(0, 50);
  const cleanMessage = String(body.message || "").trim().slice(0, 4000);

  if (!cleanName || !/^\S+@\S+\.\S+$/.test(cleanEmail) || !cleanMessage) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Valid name, email, and message are required.");
  }

  const { supabaseUrl, anonKey, serviceKey } = getServiceSupabaseConfig(env);
  const authKey = serviceKey || anonKey;
  const res = await fetch(`${supabaseUrl}/rest/v1/contact_submissions`, {
    method: "POST",
    headers: {
      apikey: authKey,
      Authorization: `Bearer ${authKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      name: cleanName,
      email: cleanEmail,
      reason: cleanReason,
      message: cleanMessage,
      status: "unread",
    }),
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => "");
    return jsonError(cors, 502, "DB_INSERT_FAILED", `Unable to submit contact message: ${errTxt}`);
  }

  const rows = await res.json().catch(() => []);
  const created = Array.isArray(rows) ? rows[0] : rows;
  return jsonResponse(cors, 200, { ok: true, success: true, id: created?.id || null }, rateLimitHeaders(rl));
}

async function handlePublicReport(request, env, cors, clientIp) {
  const rl = await checkRateLimit(env, clientIp, "public_report", 5, 900);
  if (!rl.allowed) {
    return jsonResponse(
      cors,
      429,
      { success: false, code: "RATE_LIMITED", error: `Too many reports. Retry in ${rl.resetIn}s.` },
      rateLimitHeaders(rl)
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid JSON payload.");
  }

  const tv = await verifyTurnstileFailClosed(env, body.turnstileToken, clientIp);
  if (!tv.success) {
    return jsonResponse(cors, tv.status, { success: false, code: tv.code, error: tv.error }, rateLimitHeaders(rl));
  }

  const questionPaperId = String(body.questionPaperId || "").trim();
  const issueType = String(body.issueType || "").trim();
  if (!UUID_RE.test(questionPaperId)) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Valid questionPaperId UUID is required.");
  }
  if (!ALLOWED_ISSUE_TYPES.includes(issueType)) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Unsupported issueType.");
  }

  const insertObj = {
    question_paper_id: questionPaperId,
    issue_type: issueType,
    message: body.message ? String(body.message).trim().slice(0, 500) : null,
    status: "pending",
  };
  if (typeof body.pageNumber === "number" && body.pageNumber > 0 && body.pageNumber <= 50) {
    insertObj.page_number = Math.floor(body.pageNumber);
  }

  const { supabaseUrl, anonKey, serviceKey } = getServiceSupabaseConfig(env);
  const authKey = serviceKey || anonKey;
  const res = await fetch(`${supabaseUrl}/rest/v1/question_paper_reports`, {
    method: "POST",
    headers: {
      apikey: authKey,
      Authorization: `Bearer ${authKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(insertObj),
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => "");
    return jsonError(cors, 502, "DB_INSERT_FAILED", `Unable to submit issue report: ${errTxt}`);
  }

  const rows = await res.json().catch(() => []);
  const created = Array.isArray(rows) ? rows[0] : rows;
  return jsonResponse(cors, 200, { success: true, id: created?.id || null }, rateLimitHeaders(rl));
}

async function handlePublicDonation(request, env, cors, clientIp) {
  const rl = await checkRateLimit(env, clientIp, "public_donation", 5, 900);
  if (!rl.allowed) {
    return jsonResponse(
      cors,
      429,
      { success: false, code: "RATE_LIMITED", error: `Too many submissions. Retry in ${rl.resetIn}s.` },
      rateLimitHeaders(rl)
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid JSON payload.");
  }

  const tv = await verifyTurnstileFailClosed(env, body.turnstileToken, clientIp);
  if (!tv.success) {
    return jsonResponse(cors, tv.status, { success: false, code: tv.code, error: tv.error }, rateLimitHeaders(rl));
  }

  const cleanName = String(body.donor_name || "").trim();
  const numAmount = Number(body.amount);
  const certificateId = String(body.certificate_id || "").trim().slice(0, 40);
  const cleanCourse = String(body.donor_course || "MPCian Contributor").trim().slice(0, 80);
  const cleanUtr = String(body.utr_number || "").trim().slice(0, 30);
  const cleanUpi = String(body.upi_id_paid_to || "").trim().slice(0, 80);

  if (cleanName.length < 2 || cleanName.length > 80) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Donor name must be between 2 and 80 characters.");
  }
  if (!Number.isFinite(numAmount) || numAmount < 1 || numAmount > 50000) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Contribution amount must be between 1 and 50000.");
  }
  if (!certificateId || !cleanUpi) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "certificate_id and upi_id_paid_to are required.");
  }

  const { supabaseUrl, anonKey, serviceKey } = getServiceSupabaseConfig(env);
  const authKey = serviceKey || anonKey;
  const record = {
    certificate_id: certificateId,
    donor_name: cleanName,
    donor_course: cleanCourse,
    amount: numAmount,
    utr_number: cleanUtr,
    upi_id_paid_to: cleanUpi,
    status: "submitted",
  };

  const res = await fetch(`${supabaseUrl}/rest/v1/donation_confirmations`, {
    method: "POST",
    headers: {
      apikey: authKey,
      Authorization: `Bearer ${authKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([record]),
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => "");
    return jsonError(cors, 502, "DB_INSERT_FAILED", `Failed to record contribution: ${errTxt}`);
  }

  return jsonResponse(
    cors,
    200,
    { success: true, confirmation: { ...record, created_at: new Date().toISOString() } },
    rateLimitHeaders(rl)
  );
}

async function handleScanRevision(request, env, cors) {
  const auth = await verifyAdminJwt(request, env);
  if (!auth.ok) return jsonError(cors, auth.status, auth.code, auth.message);
  const { paperId, pages, expected } = await request.json().catch(() => null) || {};
  const invalid = () => jsonError(cors, 400, "INVALID_REVISION", "Check page count, WebP files and dimensions.");
  if (!UUID_RE.test(paperId) || !Array.isArray(pages) || !Array.isArray(expected) ||
      !pages.length || pages.length > 12 || expected.length !== pages.length) return invalid();
  const bucket = env.MPC_PAPERS || env.BUCKET;
  const { supabaseUrl, serviceKey } = getServiceSupabaseConfig(env);
  if (!bucket || !serviceKey) return jsonError(cors, 503, "UNAVAILABLE", "Scan revision storage unavailable.");
  const keys = new Set(expected);
  const staged = [];
  for (const page of pages) {
    const key = page?.storageKey;
    if (!/^question-papers\/[a-f0-9-]{36}\/page-(0[1-9]|1[0-2])\.webp$/.test(key) ||
        keys.has(key) || ![page.width, page.height, page.fileSize].every(n => Number.isSafeInteger(n) && n > 0)) return invalid();
    keys.add(key);
    const obj = await bucket.head(key);
    if (!obj || obj.size !== page.fileSize || obj.httpMetadata?.contentType !== "image/webp") return invalid();
    staged.push({ storage_key: key, file_size: obj.size, width: page.width, height: page.height,
      original_filename: String(page.originalFilename || "scan.webp").slice(0, 200) });
  }
  const result = await fetch(supabaseUrl + "/rest/v1/rpc/commit_scan_revision", {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
    body: JSON.stringify({ target: paperId, actor: auth.userId, expected, staged }),
  });
  if (!result.ok || await result.json().catch(() => null) !== true)
    return jsonError(cors, 409, "REVISION_CONFLICT", "Revision unconfirmed. Reload and check protected text or concurrent changes.");
  return jsonResponse(cors, 200, { success: true });
}

async function handleAdminDeletePaper(paperId, request, env, cors) {
  const auth = await verifyAdminJwt(request, env);
  if (!auth.ok) return jsonError(cors, auth.status, auth.code, auth.message);

  if (!UUID_RE.test(paperId)) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid paper UUID.");
  }

  const { supabaseUrl, serviceKey } = getServiceSupabaseConfig(env);
  if (!serviceKey) {
    return jsonError(cors, 503, "SERVICE_UNAVAILABLE", "SUPABASE_SERVICE_ROLE_KEY is required for admin deletion.");
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  // Let PostgreSQL cascade in one transaction. A revision FK may reject
  // the delete. Never infer R2 ownership from a paper ID or a key prefix.
  const delRes = await fetch(`${supabaseUrl}/rest/v1/question_papers?id=eq.${paperId}`, {
    method: "DELETE",
    headers,
  });
  if (!delRes.ok) {
    const errTxt = await delRes.text().catch(() => "");
    return jsonError(cors, 502, "DB_DELETE_FAILED", `Failed to delete paper row: ${errTxt}`);
  }

  await purgeEdgeDiscoveryCaches(env, new URL(request.url).origin);

  return jsonResponse(cors, 200, { success: true, id: paperId, deletedR2Objects: 0 });
}

async function handleAdminDeleteSyllabus(syllabusId, request, env, cors) {
  const auth = await verifyAdminJwt(request, env);
  if (!auth.ok) return jsonError(cors, auth.status, auth.code, auth.message);

  if (!UUID_RE.test(syllabusId)) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid syllabus UUID.");
  }

  const { supabaseUrl, serviceKey } = getServiceSupabaseConfig(env);
  if (!serviceKey) {
    return jsonError(cors, 503, "SERVICE_UNAVAILABLE", "SUPABASE_SERVICE_ROLE_KEY is required for admin deletion.");
  }

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  const sylRes = await fetch(
    `${supabaseUrl}/rest/v1/syllabi?id=eq.${syllabusId}&select=id,storage_key`,
    { headers }
  );
  const sylRows = sylRes.ok ? await sylRes.json().catch(() => []) : [];
  const row = Array.isArray(sylRows) ? sylRows[0] : null;

  const keySet = new Set();
  if (/^(syllabus|syllabi)\//.test(row?.storage_key) && !String(row.storage_key).includes("..")) {
    keySet.add(String(row.storage_key));
  }

  const bucket = env.MPC_PAPERS || env.BUCKET;
  let deletedR2Objects = 0;
  if (bucket) {
    for (const prefix of [`syllabi/${syllabusId}/`, `syllabus/${syllabusId}/`]) {
      const listed = await bucket.list({ prefix }).catch(() => ({ objects: [] }));
      for (const obj of listed?.objects || []) {
        if (obj?.key) keySet.add(obj.key);
      }
    }
    const keys = Array.from(keySet);
    if (keys.length > 0) {
      await bucket.delete(keys);
      deletedR2Objects = keys.length;
    }
  }

  const delRes = await fetch(`${supabaseUrl}/rest/v1/syllabi?id=eq.${syllabusId}`, {
    method: "DELETE",
    headers,
  });
  if (!delRes.ok) {
    const errTxt = await delRes.text().catch(() => "");
    return jsonError(cors, 502, "DB_DELETE_FAILED", `Failed to delete syllabus row: ${errTxt}`);
  }

  await purgeEdgeDiscoveryCaches(env, new URL(request.url).origin);

  return jsonResponse(cors, 200, { success: true, id: syllabusId, deletedR2Objects });
}

async function handleMediaGet(key, request, env, cors, ctx) {
  const cleanKey = String(key || "").replace(/^\/+/, "");
  if (!cleanKey || cleanKey.includes("..") || cleanKey.includes("\\")) {
    return jsonError(cors, 400, "VALIDATION_ERROR", "Invalid media storage key.");
  }

  // 1. Check Cloudflare Edge Cache (`caches.default`) first for < 30ms repeat hits
  const edgeCache = typeof caches !== "undefined" && caches.default ? caches.default : null;
  const cacheReq = edgeCache ? new Request(request.url, { method: "GET" }) : null;
  if (edgeCache && cacheReq) {
    const cached = await edgeCache.match(cacheReq).catch(() => null);
    if (cached && cached.status === 200) {
      const cachedEtag = cached.headers.get("ETag");
      const ifNoneMatch = request.headers.get("If-None-Match");
      if (cachedEtag && ifNoneMatch && ifNoneMatch === cachedEtag) {
        return new Response(null, {
          status: 304,
          headers: {
            ...cors,
            "Access-Control-Allow-Origin": "*",
            ETag: cachedEtag,
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Edge-Cache": "HIT",
          },
        });
      }
      const hitHeaders = new Headers(cached.headers);
      for (const [k, v] of Object.entries(cors)) hitHeaders.set(k, v);
      hitHeaders.set("Access-Control-Allow-Origin", "*");
      hitHeaders.set("X-Edge-Cache", "HIT");
      return new Response(cached.body, { status: 200, headers: hitHeaders });
    }
  }

  const bucket = env.MPC_PAPERS || env.BUCKET;
  const obj = bucket ? await bucket.get(cleanKey) : null;
  if (!obj) {
    if (env.ENVIRONMENT === "local") {
      return Response.redirect(`https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/${cleanKey}`, 302);
    }
    return jsonError(cors, 404, "NOT_FOUND", "Media object not found.");
  }

  const rawMime = obj.httpMetadata?.contentType || guessMimeFromKey(cleanKey);
  const safeMime =
    rawMime === "application/pdf" ||
    rawMime === "image/webp" ||
    rawMime === "image/jpeg" ||
    rawMime === "image/png"
      ? rawMime
      : "application/octet-stream";

  const etag = `"${String(obj.httpEtag || obj.etag || cleanKey).replace(/"/g, "")}"`;
  const ifNoneMatch = request.headers.get("If-None-Match");
  if (ifNoneMatch && ifNoneMatch === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ...cors,
        "Access-Control-Allow-Origin": "*",
        ETag: etag,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Edge-Cache": "MISS",
      },
    });
  }

  const headers = {
    ...cors,
    "Access-Control-Allow-Origin": "*",
    "Content-Type": safeMime,
    ETag: etag,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Edge-Cache": "MISS",
  };

  const response = new Response(obj.body, { status: 200, headers });
  if (edgeCache && cacheReq && response.status === 200) {
    const putPromise = edgeCache.put(cacheReq, response.clone()).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(putPromise);
    }
  }

  return response;
}

export default {
  async fetch(request, env, ctx) {
    const cors = getCorsHeaders(request, env);
    const clientIp = getClientIp(request);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);

    if(url.pathname==="/api/search/papers" && request.method==="POST"){
      if(env.MPC_ELASTIC_ENABLED!=="true")return new Response(null,{status:503,headers:cors});
      const limit=await checkRateLimit(env,clientIp,"paper-search",60,60);
      if(!limit.allowed)return new Response(null,{status:429,headers:cors});
      return elasticSearch(request,env,cors);
    }
    if(url.pathname.startsWith("/api/access/"))return adminAccess(request,env,ctx,cors,clientIp,verifyAdminJwt);

    // 1. Health Endpoints (/health and /api/health)
    if (request.method === "GET" && (url.pathname === "/health" || url.pathname === "/api/health")) {
      return handleHealth(env, cors);
    }

    // 2. Dynamic Split Sitemaps, LLM Discovery, RSS, IndexNow Key, robots.txt & ads.txt
    const indexNowKey = (env.INDEXNOW_KEY || "4eae9fc0d023896d04f4dd5215f12a60").trim();
    if (request.method === "GET" && url.pathname === `/${indexNowKey}.txt`) {
      return new Response(indexNowKey, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
      });
    }
    if (request.method === "GET" && url.pathname === "/ads.txt") {
      return new Response("google.com, pub-6478099902530820, DIRECT, f08c47fec0942fa0\n", {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=3600" },
      });
    }
    if (request.method === "GET" && url.pathname === "/robots.txt") {
      const siteBase = (env.SITE_BASE_URL || "https://mpcquestions.com").replace(/\/+$/, "");
      const robotsTxt = [
        "User-agent: *",
        "Allow: /",
        "Allow: /ads.txt",
        "Allow: /llms.txt",
        "Allow: /llms-full.txt",
        "Allow: /rss.xml",
        "",
        "User-agent: Googlebot",
        "Allow: /",
        "",
        "User-agent: Bingbot",
        "Allow: /",
        "",
        "User-agent: Mediapartners-Google",
        "Allow: /",
        "",
        "User-agent: Google-adstxt",
        "Allow: /ads.txt",
        "",
        "User-agent: OAI-SearchBot",
        "Allow: /",
        "",
        "User-agent: GPTBot",
        "Allow: /",
        "",
        "User-agent: ClaudeBot",
        "Allow: /",
        "",
        "User-agent: PerplexityBot",
        "Allow: /",
        "",
        "User-agent: Google-Extended",
        "Allow: /",
        "",
        "Disallow: /admin",
        "Disallow: /admin/*",
        "Disallow: /upload",
        "Disallow: /syllabus/upload",
        "Disallow: /donate",
        "Disallow: /api/private",
        "Disallow: /*?q=*",
        "Disallow: /*?page=*",
        "",
        `Sitemap: ${siteBase}/sitemap-index.xml`,
        "",
      ].join("\n");
      return new Response(robotsTxt, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }
    if (request.method === "GET" && (url.pathname === "/sitemap-index.xml" || url.pathname === "/sitemap.xml")) {
      try {
        return await handleSitemapIndexXml(env);
      } catch (err) {
        return jsonError(cors, 502, "UPSTREAM_ERROR", err.message || "Failed to generate sitemap index.");
      }
    }
    if (request.method === "GET" && url.pathname === "/sitemap-static.xml") {
      try {
        return await handleSitemapStaticXml(env);
      } catch (err) {
        return jsonError(cors, 502, "UPSTREAM_ERROR", err.message || "Failed to generate static sitemap.");
      }
    }
    if (request.method === "GET" && url.pathname === "/sitemap-syllabus.xml") {
      try {
        return await handleSitemapSyllabusXml(env);
      } catch (err) {
        return jsonError(cors, 502, "UPSTREAM_ERROR", err.message || "Failed to generate syllabus sitemap.");
      }
    }
    const qSitemapMatch = request.method === "GET" ? url.pathname.match(/^\/sitemap-questions-(\d+)\.xml$/) : null;
    if (qSitemapMatch) {
      try {
        return await handleSitemapQuestionsChunkXml(env, qSitemapMatch[1]);
      } catch (err) {
        return jsonError(cors, 502, "UPSTREAM_ERROR", err.message || "Failed to generate question papers sitemap.");
      }
    }
    if (request.method === "GET" && url.pathname === "/llms.txt") {
      try {
        return await handleLlmsTxt(env);
      } catch (err) {
        return jsonError(cors, 502, "UPSTREAM_ERROR", err.message || "Failed to generate llms.txt.");
      }
    }
    if (request.method === "GET" && url.pathname === "/llms-full.txt") {
      try {
        return await handleLlmsFullTxt(env);
      } catch (err) {
        return jsonError(cors, 502, "UPSTREAM_ERROR", err.message || "Failed to generate llms-full.txt.");
      }
    }
    if (request.method === "GET" && url.pathname === "/rss.xml") {
      try {
        return await handleRssXml(env);
      } catch (err) {
        return jsonError(cors, 502, "UPSTREAM_ERROR", err.message || "Failed to generate rss.xml.");
      }
    }

    // 3. Edge Bot Renderer & SPA Routes
    if (
      request.method === "GET" &&
      (url.pathname === "/" ||
        url.pathname === "/questions" ||
        url.pathname.startsWith("/questions/") ||
        url.pathname.startsWith("/syllabus/"))
    ) {
      try {
        return await handleBotOrSpaRoute(request, env, url);
      } catch (err) {
        return new Response(`Upstream error: ${escapeHtml(err.message)}`, {
          status: 502,
          headers: { "Content-Type": "text/plain; charset=utf-8", Vary: "User-Agent" },
        });
      }
    }

    // 4. Standalone Turnstile & Rate-Limit Utilities
    if (url.pathname === "/verify-turnstile" && request.method === "POST") {
      const rl = await checkRateLimit(env, clientIp, "turnstile", 60, 600);
      if (!rl.allowed) return jsonError(cors, 429, "RATE_LIMITED", "Verification rate limit reached.");
      const body = await request.json().catch(() => ({}));
      const tv = await verifyTurnstileFailClosed(env, body.token, clientIp);
      if (!tv.success) return jsonError(cors, tv.status, tv.code, tv.error);
      return jsonResponse(cors, 200, { success: true, verifiedAt: new Date().toISOString() });
    }

    if (url.pathname === "/api/rate-limit-check" && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const action = String(body.action || "general");
      const limit = action === "search" ? 30 : action === "admin_login" ? 5 : 60;
      const windowSec = action === "admin_login" ? 900 : 60;
      const rl = await checkRateLimit(env, clientIp, action, limit, windowSec);
      return jsonResponse(cors, rl.allowed ? 200 : 429, rl, rateLimitHeaders(rl));
    }

    // 4b. Protected Public Mutations (Turnstile fail-closed + KV Rate Limit + Service Role DB Write)
    if (url.pathname === "/api/public/contact" && request.method === "POST") {
      return handlePublicContact(request, env, cors, clientIp);
    }
    if (url.pathname === "/api/public/report" && request.method === "POST") {
      return handlePublicReport(request, env, cors, clientIp);
    }
    if (url.pathname === "/api/public/donation" && request.method === "POST") {
      return handlePublicDonation(request, env, cors, clientIp);
    }

    // 5. Server-side Gemini OCR Proxy & Approval Webhook (Admin JWT required)
    if (url.pathname === "/api/ocr" && request.method === "POST") {
      return handleOcrProxy(request, env, cors, clientIp);
    }

    if (url.pathname === "/api/webhooks/paper-approved" && request.method === "POST") {
      const rl = await checkRateLimit(env, clientIp, "admin_mut", 15, 60);
      if (!rl.allowed) return jsonResponse(cors, 429, { success: false, code: "RATE_LIMITED", error: "Too many admin requests." }, rateLimitHeaders(rl));
      return handlePaperApprovedWebhook(request, env, cors);
    }

    if (request.method === "POST" && url.pathname === "/api/admin/scan-revisions") {
      const rl = await checkRateLimit(env, clientIp, "admin_mut", 15, 60);
      if (!rl.allowed) return jsonError(cors, 429, "RATE_LIMITED", "Retry later.");
      return handleScanRevision(request, env, cors);
    }

    // 5b. Atomic Admin Delete Endpoints (R2 Cleanup + DB Row Delete)
    if (request.method === "DELETE" && url.pathname.startsWith("/api/admin/paper/")) {
      const rl = await checkRateLimit(env, clientIp, "admin_mut", 15, 60);
      if (!rl.allowed) return jsonResponse(cors, 429, { success: false, code: "RATE_LIMITED", error: "Too many admin requests." }, rateLimitHeaders(rl));
      const paperId = url.pathname.slice("/api/admin/paper/".length).trim();
      return handleAdminDeletePaper(paperId, request, env, cors);
    }
    if (request.method === "DELETE" && url.pathname.startsWith("/api/admin/syllabus/")) {
      const rl = await checkRateLimit(env, clientIp, "admin_mut", 15, 60);
      if (!rl.allowed) return jsonResponse(cors, 429, { success: false, code: "RATE_LIMITED", error: "Too many admin requests." }, rateLimitHeaders(rl));
      const syllabusId = url.pathname.slice("/api/admin/syllabus/".length).trim();
      return handleAdminDeleteSyllabus(syllabusId, request, env, cors);
    }

    // 5c. Media Delivery Proxy (`/media/*` + local R2 paths)
    if (request.method === "GET" && url.pathname.startsWith("/media/")) {
      return handleMediaGet(url.pathname.slice("/media/".length), request, env, cors, ctx);
    }

    // Serve local R2 objects in isolated local dev
    if (
      env.ENVIRONMENT === "local" &&
      request.method === "GET" &&
      (url.pathname.startsWith("/papers/") ||
        url.pathname.startsWith("/question-papers/") ||
        url.pathname.startsWith("/syllabus/") ||
        url.pathname.startsWith("/syllabi/"))
    ) {
      return handleMediaGet(url.pathname.replace(/^\/+/, ""), request, env, cors, ctx);
    }

    // 6. Storage Upload & Delete Endpoints (Zero Shared Static Token!)
    if (
      request.method === "POST" &&
      (url.pathname === "/upload" ||
        url.pathname === "/upload/paper-page" ||
        url.pathname === "/upload/syllabus" ||
        url.pathname === "/api/upload/syllabus" ||
        url.pathname === "/upload/admin")
    ) {
      return handleUpload(request, env, cors, clientIp, url.pathname);
    }

    if (url.pathname === "/delete" && request.method === "DELETE") {
      return handleDelete(request, env, cors);
    }

    return jsonError(cors, 404, "NOT_FOUND", "Endpoint not found.");
  },

  async scheduled(event, env) {
    await tick(env,event.scheduledTime);
    const ping = await pingSupabase(env);
    if (env.RATE_LIMIT_KV) {
      await env.RATE_LIMIT_KV.put(
        "health:last_cron",
        JSON.stringify({ timestamp: new Date().toISOString(), cronTrigger: event.cron, supabaseHealthy: ping.healthy }),
        { expirationTtl: 86400 * 7 }
      ).catch(() => {});
    }
  },
};
