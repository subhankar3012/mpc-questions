/**
 * MPC Questions — Production Hardened Cloudflare Worker
 * Handles secure WebP uploads & deletions directly to Cloudflare R2 bucket.
 *
 * Environment Bindings:
 * - BUCKET: R2Bucket binding to 'mpc-questions-papers'
 * - UPLOAD_TOKEN: Secret environment variable
 * - PUBLIC_BASE_URL: CDN URL e.g. 'https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev'
 */

const ALLOWED_ORIGINS = [
  "https://mpcquestions.com",
  "https://www.mpcquestions.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

function getCorsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Paper-Id, X-Page-Number, X-Storage-Key, X-Upload-Token",
    "Access-Control-Max-Age": "86400",
  };
}

export default {
  async fetch(request, env) {
    const cors = getCorsHeaders(request);

    // 1. Handle CORS Preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);

    // 2. Health Check
    if (url.pathname === "/health" || url.pathname === "/") {
      return new Response(JSON.stringify({ status: "ok", service: "mpc-r2-upload" }), {
        status: 200,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // 3. Security: Check Authorization Token
    const expectedToken = env.UPLOAD_TOKEN || "mpc-upload-2025-secure-token";
    const clientToken = request.headers.get("X-Upload-Token");

    if (!clientToken || clientToken !== expectedToken) {
      return new Response(JSON.stringify({ error: "Unauthorized: Invalid upload token" }), {
        status: 401,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    // 4. Handle Upload: POST /upload
    if (url.pathname === "/upload" && request.method === "POST") {
      try {
        const paperId = request.headers.get("X-Paper-Id") || "";
        const pageNumberHeader = request.headers.get("X-Page-Number");
        const customStorageKey = request.headers.get("X-Storage-Key");
        const contentType = request.headers.get("Content-Type") || "image/webp";

        // Prevent path traversal
        if (paperId.includes("..") || paperId.includes("/") || paperId.includes("\\")) {
          return new Response(JSON.stringify({ error: "Invalid paper ID: Path traversal detected." }), {
            status: 400,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }

        let storageKey = "";

          // Validate custom storage key: strictly under question-papers/{paperId}/, notices/{paperId}/, or docs/{paperId}/
          const isAllowedPrefix =
            customStorageKey.startsWith(`question-papers/${paperId}/`) ||
            customStorageKey.startsWith(`notices/${paperId}/`) ||
            customStorageKey.startsWith(`docs/${paperId}/`) ||
            (paperId === "settings" && customStorageKey.startsWith("question-papers/settings/"));

          if (customStorageKey.includes("..") || !isAllowedPrefix) {
            return new Response(
              JSON.stringify({ error: `Invalid custom storage key: must start with question-papers/${paperId}/, notices/${paperId}/, or docs/${paperId}/` }),
              { status: 400, headers: { ...cors, "Content-Type": "application/json" } }
            );
          }
          storageKey = customStorageKey;
        } else if (pageNumberHeader) {
          const pageNumber = parseInt(pageNumberHeader, 10);
          if (isNaN(pageNumber) || pageNumber < 1 || pageNumber > 50) {
            return new Response(JSON.stringify({ error: "Invalid page number (1-50 allowed)" }), {
              status: 400,
              headers: { ...cors, "Content-Type": "application/json" },
            });
          }
          const padded = String(pageNumber).padStart(2, "0");
          storageKey = `question-papers/${paperId}/page-${padded}.webp`;
        } else {
          return new Response(
            JSON.stringify({ error: "Missing X-Page-Number or X-Storage-Key header" }),
            { status: 400, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        // Validate Content-Type: Must be image/webp (or image/png for static settings QR)
        const isSettings = paperId === "settings";
        if (isSettings) {
          if (!contentType.startsWith("image/")) {
            return new Response(JSON.stringify({ error: "Only image files allowed for settings assets." }), {
              status: 400,
              headers: { ...cors, "Content-Type": "application/json" },
            });
          }
        } else {
          if (contentType !== "image/webp" && !storageKey.endsWith(".webp")) {
            return new Response(JSON.stringify({ error: "Only WebP images (.webp) are permitted for question papers." }), {
              status: 400,
              headers: { ...cors, "Content-Type": "application/json" },
            });
          }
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
            JSON.stringify({ error: `Image exceeds maximum allowed size of 10MB (${bodyBuffer.byteLength} bytes).` }),
            { status: 413, headers: { ...cors, "Content-Type": "application/json" } }
          );
        }

        // Write to Cloudflare R2
        const bucket = env.BUCKET || env.MPC_PAPERS;
        if (!bucket) {
          return new Response(JSON.stringify({ error: "Storage bucket binding not found." }), {
            status: 500,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }

        await bucket.put(storageKey, bodyBuffer, {
          httpMetadata: {
            contentType,
            cacheControl: "public, max-age=31536000, immutable",
          },
        });

        const publicBase = env.PUBLIC_BASE_URL || "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";
        const publicUrl = `${publicBase.replace(/\/+$/, "")}/${storageKey}`;

        return new Response(
          JSON.stringify({
            success: true,
            storageKey,
            fileSize: bodyBuffer.byteLength,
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

    // 5. Handle Delete: DELETE /delete
    if (url.pathname === "/delete" && request.method === "DELETE") {
      try {
        const paperId = request.headers.get("X-Paper-Id");
        if (!paperId || paperId.includes("..") || paperId.includes("/") || paperId.includes("\\")) {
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
        const bucket = env.BUCKET || env.MPC_PAPERS;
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
};
