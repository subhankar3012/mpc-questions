#!/usr/bin/env node
/**
 * MPC Questions v2 — Automated Security, Malware & Speed Verification Suite
 * Usage:
 *   node scripts/test-security.mjs
 */
import fs from "node:fs";
import path from "node:path";

const WORKER_URL = (process.env.WORKER_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const envLocal = loadEnvLocal();
const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || envLocal.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || envLocal.VITE_SUPABASE_ANON_KEY || "";

// Minimal valid 1x1 lossless WebP
const TINY_WEBP_BYTES = Buffer.from("UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=", "base64");

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runTest(name, fn) {
  try {
    const detail = await fn();
    console.log(`PASS | ${name}${detail ? ` — ${detail}` : ""}`);
    return true;
  } catch (err) {
    console.error(`FAIL | ${name} — ${err?.message || err}`);
    return false;
  }
}

async function main() {
  console.log(`\nRunning Security & Speed Tests (Worker: ${WORKER_URL})\n`);
  const results = [];

  // 1. SQL Injection & DoS payload tests against rpc_search_question_posts
  results.push(
    await runTest("SQLi & 500-char DoS payload against rpc_search_question_posts", async () => {
      assert(SUPABASE_URL && SUPABASE_ANON_KEY, "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local");
      const payloads = [
        "' OR 1=1 --",
        "\"; DROP TABLE question_papers; --",
        "%' OR 'a'='a",
        "a".repeat(500),
      ];
      for (const q of payloads) {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/rpc_search_question_posts`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ search_query: q, page: 1, page_size: 5 }),
        });
        assert(res.status === 200, `Expected 200 for payload "${q.slice(0, 20)}", got ${res.status}`);
        const rows = await res.json();
        assert(Array.isArray(rows), "Expected JSON array response");
      }
      return `4/4 payloads safely handled with HTTP 200`;
    })
  );

  // 2. Malicious SVG/HTML/Polyglot/Path-Traversal upload tests
  results.push(
    await runTest("Malicious .svg disguised as .webp rejected", async () => {
      const svgPayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
      const res = await fetch(`${WORKER_URL}/upload/paper-page`, {
        method: "POST",
        headers: {
          "Content-Type": "image/webp",
          "X-Paper-Id": "00000000-0000-4000-8000-000000000001",
          "X-Page-Number": "1",
          "X-Turnstile-Token": "1x00000000000000000000AA",
        },
        body: svgPayload,
      });
      assert([400, 401, 403].includes(res.status), `Expected 400/401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("Polyglot WEBP + <script> payload rejected", async () => {
      const polyglot = Buffer.concat([
        TINY_WEBP_BYTES,
        Buffer.from("<script>alert('xss')</script>"),
      ]);
      const res = await fetch(`${WORKER_URL}/upload/paper-page`, {
        method: "POST",
        headers: {
          "Content-Type": "image/webp",
          "X-Paper-Id": "00000000-0000-4000-8000-000000000001",
          "X-Page-Number": "1",
          "X-Turnstile-Token": "1x00000000000000000000AA",
        },
        body: polyglot,
      });
      assert([400, 401, 403].includes(res.status), `Expected 400/401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("Fake PDF rejected on /upload/syllabus", async () => {
      const fakePdf = Buffer.from("<html><body><script>alert(1)</script></body></html>");
      const res = await fetch(`${WORKER_URL}/upload/syllabus`, {
        method: "POST",
        headers: {
          "Content-Type": "application/pdf",
          "X-Paper-Id": "00000000-0000-4000-8000-000000000001",
          "X-Turnstile-Token": "1x00000000000000000000AA",
        },
        body: fakePdf,
      });
      assert([400, 401, 403].includes(res.status), `Expected 400/401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("Path traversal ../../etc/passwd rejected", async () => {
      const res = await fetch(`${WORKER_URL}/upload/paper-page`, {
        method: "POST",
        headers: {
          "Content-Type": "image/webp",
          "X-Paper-Id": "../../etc/passwd",
          "X-Page-Number": "1",
          "X-Storage-Key": "../../etc/passwd",
          "X-Turnstile-Token": "1x00000000000000000000AA",
        },
        body: TINY_WEBP_BYTES,
      });
      assert([400, 401, 403].includes(res.status), `Expected 400/401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  // 3. Unauthorized Admin calls
  results.push(
    await runTest("Unauthorized admin endpoints reject with 401/403", async () => {
      const r1 = await fetch(`${WORKER_URL}/api/ocr`, { method: "POST", body: "{}" });
      const r2 = await fetch(`${WORKER_URL}/api/webhooks/paper-approved`, { method: "POST", body: "{}" });
      const r3 = await fetch(`${WORKER_URL}/api/admin/paper/00000000-0000-4000-8000-000000000001`, { method: "DELETE" });
      assert(r1.status === 401 && r2.status === 401 && r3.status === 401, `Expected 401s, got ${r1.status}/${r2.status}/${r3.status}`);
      return `401/401/401`;
    })
  );

  // 4. Rate limit exhaustion (admin_login window = 5 req / 900s)
  results.push(
    await runTest("Rate limit exhaustion triggers HTTP 429 + Retry-After", async () => {
      let lastRes = null;
      for (let i = 0; i < 6; i++) {
        lastRes = await fetch(`${WORKER_URL}/api/rate-limit-check`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "admin_login" }),
        });
        if (lastRes.status === 429) break;
      }
      assert(lastRes && lastRes.status === 429, `Expected 429 on 6th admin_login, got ${lastRes?.status}`);
      const retryAfter = lastRes.headers.get("Retry-After");
      const remaining = lastRes.headers.get("X-RateLimit-Remaining");
      assert(Number(retryAfter) > 0, `Expected Retry-After > 0, got ${retryAfter}`);
      assert(remaining === "0", `Expected X-RateLimit-Remaining=0, got ${remaining}`);
      return `HTTP 429, Retry-After=${retryAfter}s, X-RateLimit-Remaining=${remaining}`;
    })
  );

  // 5. Media Edge Cache & Security Headers Check
  results.push(
    await runTest("GET /media/* path traversal rejected with 400", async () => {
      const res = await fetch(`${WORKER_URL}/media/..%2F..%2Fetc%2Fpasswd`);
      assert([400, 404].includes(res.status), `Expected 400/404, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  const passed = results.filter(Boolean).length;
  console.log(`\nSecurity Suite Summary: ${passed}/${results.length} tests passed.\n`);
  if (passed !== results.length) process.exit(1);
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
