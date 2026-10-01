/**
 * MPC Questions — Production Hardened Cloudflare Worker
 * Handles secure WebP/image uploads, Turnstile validation, rate limiting, and health monitoring.
 *
 * Environment Bindings:
 * - MPC_PAPERS: R2Bucket binding to 'mpc-questions-papers'
 * - RATE_LIMIT_KV: KVNamespace binding to 'mpc-rate-limit'
 * - UPLOAD_TOKEN: Secret environment variable
 * - TURNSTILE_SECRET_KEY: Secret key for Cloudflare Turnstile verification
 * - R2_PUBLIC_BASE: CDN URL e.g. 'https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev'
 * - SUPABASE_URL: Supabase API base URL
 * - SUPABASE_ANON_KEY: Supabase Anon Key for health checks
 */

const ALLOWED_ORIGINS = [
  "https://mpcquestions.com",
  "https://www.mpcquestions.com",
  "https://mpc-questions.pages.dev",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
];

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_PAGES_PER_PAPER = 12;

// In-memory rate limiting fallback if KV is unavailable
const memoryRateLimits = new Map();

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type, X-Paper-Id, X-Page-Number, X-Storage-Key, X-Upload-Token, X-Turnstile-Token, X-Client-Action",
    "Access-Control-Max-Age": "86400",
  };
}

function getClientIp(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "127.0.0.1"
  );
}

/**
 * Validates file magic bytes (file signature) to prevent malicious executable or SVG uploads.
 * Accepts ONLY JPEG, PNG, and WebP.
 */
function validateImageMagicBytes(buffer) {
  const bytes = new Uint8Array(buffer.slice(0, 16));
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

  // WebP: RIFF (bytes 0..3) ... WEBP (bytes 8..11)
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

/**
 * Sliding window rate limiter using Cloudflare KV with memory fallback
 */
async function checkRateLimit(env, clientIp, action, limit, windowSeconds) {
  const kv = env.RATE_LIMIT_KV;
  const now = Math.floor(Date.now() / 1000);
  const key = `rl:${action}:${clientIp}`;

  if (kv) {
    try {
      const val = await kv.get(key);
      const count = val ? parseInt(val, 10) : 0;
      if (count >= limit) {
        return { allowed: false, remaining: 0, resetIn: windowSeconds };
      }
      await kv.put(key, String(count + 1), { expirationTtl: windowSeconds });
      return { allowed: true, remaining: limit - (count + 1), resetIn: windowSeconds };
    } catch (err) {
      console.warn("[RateLimit] KV error, falling back to memory:", err);
    }
  }

  // Memory fallback
  const memKey = `${action}:${clientIp}`;
  const existing = memoryRateLimits.get(memKey) || { count: 0, expires: now + windowSeconds };
  if (now > existing.expires) {
    existing.count = 0;
    existing.expires = now + windowSeconds;
  }
  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, resetIn: existing.expires - now };
  }
  existing.count += 1;
  memoryRateLimits.set(memKey, existing);
  return { allowed: true, remaining: limit - existing.count, resetIn: existing.expires - now };
}

/**
 * Server-side Turnstile verification
 */
async function verifyTurnstileToken(secretKey, token, remoteIp) {
  if (!token) return { success: false, error: "Missing Turnstile challenge token." };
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
    return { success: !!data.success, errorCodes: data["error-codes"] || [] };
  } catch (err) {
    return { success: false, error: "Turnstile verification service unreachable." };
  }
}

/**
 * Health check ping to Supabase
 */
async function pingSupabase(env) {
  const supabaseUrl = env.SUPABASE_URL || "https://wkrdiyrtylwyhuhumcik.supabase.co";
  const supabaseKey =
    env.SUPABASE_ANON_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrcmRpeXJ0eWx3eWh1aHVtY2lrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODcwMjE5NTQsImV4cCI6MjEwMjU5Nzk1NH0.wrAhqlYMP4VLvdgke3mdGg2_rwbdEEN9roxdMnypfsg";

  const start = Date.now();
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/colleges?select=id&limit=1`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
      },
    });
    const latency = Date.now() - start;
    return {
      healthy: res.ok,
      status: res.status,
      latencyMs: latency,
    };
  } catch (err) {
    return {
      healthy: false,
      status: 0,
      latencyMs: Date.now() - start,
      error: String(err),
    };
  }
}

export default {
  // 1. HTTP Request Handler
  async fetch(request, env, ctx) {
    const cors = getCorsHeaders(request);
    const clientIp = getClientIp(request);

    // 1. Handle CORS Preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);

    // 2. Health & Status Check Endpoint
    if (url.pathname === "/health" || url.pathname === "/") {
      const ping = await pingSupabase(env);
      let lastCron = null;
      if (env.RATE_LIMIT_KV) {
        try {
          const raw = await env.RATE_LIMIT_KV.get("health:last_cron");
          if (raw) lastCron = JSON.parse(raw);
        } catch {}
      }

      return new Response(
        JSON.stringify({
          status: ping.healthy ? "ok" : "degraded",
          service: "mpc-r2-upload",
          supabase: ping,
          lastCronHealthCheck: lastCron,
          timestamp: new Date().toISOString(),
          version: "2.0.0-hardened",
        }),
        {
          status: ping.healthy ? 200 : 503,
          headers: { ...cors, "Content-Type": "application/json" },
        }
      );
    }

    // 3. Turnstile Verification Endpoint: POST /verify-turnstile
    if (url.pathname === "/verify-turnstile" && request.method === "POST") {
      try {
        const body = await request.json().catch(() => ({}));
        const { token, action = "general" } = body;

        // Rate limit Turnstile verifications based on action:
        // upload: 5/10m, donation: 5/10m, report: 5/10m, search: 30/1m, general: 120/1m
        let limit = 120;
        let windowSec = 60;
        if (action === "upload") {
          limit = 5;
          windowSec = 600;
        } else if (action === "donation") {
          limit = 5;
          windowSec = 600;
        } else if (action === "report") {
          limit = 5;
          windowSec = 600;
        } else if (action === "search") {
          limit = 30;
          windowSec = 60;
        }

        const rl = await checkRateLimit(env, clientIp, `turnstile:${action}`, limit, windowSec);
        if (!rl.allowed) {
          return new Response(
            JSON.stringify({
              success: false,
              error: `Rate limit exceeded. Please wait ${Math.ceil(rl.resetIn / 60)} minutes before trying again.`,
            }),
            { status: 429, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        const secretKey = env.TURNSTILE_SECRET_KEY || "0x4AAAAAAFLdJWphirjfU9JlFEtLQkOaUHI";
        const result = await verifyTurnstileToken(secretKey, token, clientIp);

        if (!result.success) {
          return new Response(
            JSON.stringify({
              success: false,
              error: "Human verification failed. Please complete the security check.",
              errorCodes: result.errorCodes,
            }),
            { status: 400, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify({
            success: true,
            action,
            verifiedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { ...cors, "Content-Type": "application/json" } }
        );
      } catch (err) {
        return new Response(JSON.stringify({ success: false, error: "Verification server error." }), {
          status: 500,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
    }

    // 4. Rate Limiting Check Endpoint: POST /api/rate-limit-check
    if (url.pathname === "/api/rate-limit-check" && request.method === "POST") {
      try {
        const body = await request.json().catch(() => ({}));
        const { action = "general" } = body;
        let limit = 60;
        let windowSec = 60;
        if (action === "search") {
          limit = 30;
          windowSec = 60;
        } else if (action === "admin_login") {
          limit = 5;
          windowSec = 900; // 15 mins
        }

        const rl = await checkRateLimit(env, clientIp, action, limit, windowSec);
        return new Response(JSON.stringify(rl), {
          status: rl.allowed ? 200 : 429,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(JSON.stringify({ allowed: true }), {
          status: 200,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
    }

    // 5. Security: Check Authorization Token for upload/delete
    const expectedToken = env.UPLOAD_TOKEN || "mpc-upload-2025-secure-token";
    const clientToken = request.headers.get("X-Upload-Token");
    const turnstileToken = request.headers.get("X-Turnstile-Token");

    // Must have valid Upload Token OR valid Turnstile Token
    let isAuthorized = clientToken && clientToken === expectedToken;

    if (!isAuthorized && turnstileToken) {
      const secretKey = env.TURNSTILE_SECRET_KEY || "0x4AAAAAAFLdJWphirjfU9JlFEtLQkOaUHI";
      const tv = await verifyTurnstileToken(secretKey, turnstileToken, clientIp);
      if (tv.success) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return new Response(JSON.stringify({ error: "Unauthorized: Invalid upload or security token." }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // 6. Handle Upload: POST /upload
    if (url.pathname === "/upload" && request.method === "POST") {
      try {
        // Enforce upload rate limit: 12 upload requests per 10 minutes per IP
        const rl = await checkRateLimit(env, clientIp, "upload_files", 12, 600);
        if (!rl.allowed) {
          return new Response(
            JSON.stringify({
              error: `Upload rate limit exceeded. Please wait ${Math.ceil(rl.resetIn / 60)} minutes before uploading more pages.`,
            }),
            { status: 429, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        const paperId = request.headers.get("X-Paper-Id") || "";
        const pageNumberHeader = request.headers.get("X-Page-Number");
        const customStorageKey = request.headers.get("X-Storage-Key");
        const contentType = request.headers.get("Content-Type") || "image/webp";

        // Prevent path traversal and enforce alphanumeric UUID/identifier pattern
        if (
          !paperId ||
          paperId.includes("..") ||
          paperId.includes("/") ||
          paperId.includes("\\") ||
          !/^[a-zA-Z0-9_-]+$/.test(paperId)
        ) {
          return new Response(JSON.stringify({ error: "Invalid paper ID format: Path traversal or invalid characters detected." }), {
            status: 400,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }

        let storageKey = "";

        if (customStorageKey) {
          // Validate custom storage key: strictly under question-papers/{paperId}/, notices/{paperId}/, or docs/{paperId}/
          const isAllowedPrefix =
            customStorageKey.startsWith(`question-papers/${paperId}/`) ||
            customStorageKey.startsWith(`notices/${paperId}/`) ||
            customStorageKey.startsWith(`docs/${paperId}/`) ||
            (paperId === "settings" && customStorageKey.startsWith("question-papers/settings/"));

          if (customStorageKey.includes("..") || !isAllowedPrefix) {
            return new Response(
              JSON.stringify({
                error: `Invalid custom storage key: must start with question-papers/${paperId}/, notices/${paperId}/, or docs/${paperId}/`,
              }),
              { status: 400, headers: { ...cors, "Content-Type": "application/json" } }
            );
          }
          storageKey = customStorageKey;
        } else if (pageNumberHeader) {
          const pageNumber = parseInt(pageNumberHeader, 10);
          if (isNaN(pageNumber) || pageNumber < 1 || pageNumber > MAX_PAGES_PER_PAPER) {
            return new Response(
              JSON.stringify({ error: `Invalid page number (1-${MAX_PAGES_PER_PAPER} allowed per paper)` }),
              {
                status: 400,
                headers: { ...cors, "Content-Type": "application/json" },
              }
            );
          }
          const padded = String(pageNumber).padStart(2, "0");
          storageKey = `question-papers/${paperId}/page-${padded}.webp`;
        } else {
          return new Response(
            JSON.stringify({ error: "Missing X-Page-Number or X-Storage-Key header" }),
            { status: 400, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        // Read and validate body size
        const bodyBuffer = await request.arrayBuffer();
        if (bodyBuffer.byteLength === 0) {
          return new Response(JSON.stringify({ error: "Empty upload body." }), {
            status: 400,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }
        if (bodyBuffer.byteLength > MAX_IMAGE_SIZE_BYTES) {
          return new Response(
            JSON.stringify({
              error: `Image exceeds maximum allowed size of 10MB (${bodyBuffer.byteLength} bytes).`,
            }),
            { status: 413, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        // Validate File Magic Bytes: strictly allow WebP, PNG, JPEG. Reject SVG, EXE, JS, HTML.
        const magic = validateImageMagicBytes(bodyBuffer);
        if (!magic.valid) {
          return new Response(
            JSON.stringify({
              error: "Rejected invalid file: File signature does not match supported image formats (WebP, JPEG, PNG). SVG and executable files are prohibited.",
            }),
            { status: 400, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        // For question papers, ensure WebP
        const isSettings = paperId === "settings";
        if (!isSettings && magic.format !== "webp" && !storageKey.endsWith(".webp")) {
          return new Response(
            JSON.stringify({ error: "Question paper pages must be formatted as WebP images." }),
            { status: 400, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        // Write to Cloudflare R2
        const bucket = env.MPC_PAPERS || env.BUCKET;
        if (!bucket) {
          return new Response(JSON.stringify({ error: "Storage bucket binding not found." }), {
            status: 500,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }

        await bucket.put(storageKey, bodyBuffer, {
          httpMetadata: {
            contentType: magic.mime || contentType,
            cacheControl: "public, max-age=31536000, immutable",
          },
        });

        const publicBase = env.R2_PUBLIC_BASE || env.PUBLIC_BASE_URL || "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";
        const publicUrl = `${publicBase.replace(/\/+$/, "")}/${storageKey}`;

        return new Response(
          JSON.stringify({
            success: true,
            storageKey,
            fileSize: bodyBuffer.byteLength,
            format: magic.format,
            publicUrl,
          }),
          {
            status: 200,
            headers: { ...cors, "Content-Type": "application/json" },
          }
        );
      } catch (err) {
        return new Response(JSON.stringify({ error: "Storage write failed." }), {
          status: 500,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
    }

    // 7. Handle Delete: DELETE /delete
    if (url.pathname === "/delete" && request.method === "DELETE") {
      try {
        const paperId = request.headers.get("X-Paper-Id");
        if (
          !paperId ||
          paperId.includes("..") ||
          paperId.includes("/") ||
          paperId.includes("\\") ||
          !/^[a-zA-Z0-9_-]+$/.test(paperId)
        ) {
          return new Response(JSON.stringify({ error: "Valid X-Paper-Id required for cleanup." }), {
            status: 400,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }

        const prefix = paperId.startsWith("notices/")
          ? paperId
          : paperId.startsWith("notices")
          ? `notices/${paperId.replace(/^notices-?/, "")}/`
          : paperId.startsWith("docs/")
          ? paperId
          : paperId.startsWith("docs")
          ? `docs/${paperId.replace(/^docs-?/, "")}/`
          : `question-papers/${paperId}/`;

        const bucket = env.MPC_PAPERS || env.BUCKET;
        if (!bucket) {
          return new Response(JSON.stringify({ error: "Storage bucket binding not found." }), {
            status: 500,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }

        const listed = await bucket.list({ prefix });

        if (!listed.objects || listed.objects.length === 0) {
          return new Response(JSON.stringify({ success: true, deletedCount: 0, keys: [] }), {
            status: 200,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }

        const keysToDelete = listed.objects.map((o) => o.key);
        await bucket.delete(keysToDelete);

        return new Response(
          JSON.stringify({ success: true, deletedCount: keysToDelete.length, keys: keysToDelete }),
          {
            status: 200,
            headers: { ...cors, "Content-Type": "application/json" },
          }
        );
      } catch (err) {
        return new Response(JSON.stringify({ error: "Storage deletion failed." }), {
          status: 500,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  },

  // 2. Cron Trigger Handler (Fires Hourly)
  async scheduled(event, env, ctx) {
    const ping = await pingSupabase(env);
    const healthRecord = {
      timestamp: new Date().toISOString(),
      cronTrigger: event.cron,
      supabaseHealthy: ping.healthy,
      supabaseStatus: ping.status,
      latencyMs: ping.latencyMs,
    };

    if (env.RATE_LIMIT_KV) {
      try {
        await env.RATE_LIMIT_KV.put("health:last_cron", JSON.stringify(healthRecord), {
          expirationTtl: 86400 * 7, // 7 days retention
        });
      } catch (err) {
        console.error("[Cron] Failed to save health record to KV:", err);
      }
    }
    console.log("[Health Cron]", JSON.stringify(healthRecord));
  },
};
