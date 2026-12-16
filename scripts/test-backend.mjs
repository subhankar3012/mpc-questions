#!/usr/bin/env node
/**
 * MPC Questions v2 — Automated Local Backend Verification Suite
 * Tests Cloudflare Worker endpoints on http://127.0.0.1:8787
 *
 * Usage:
 *   node scripts/test-backend.mjs
 */

const BASE_URL = (process.env.WORKER_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");

// Minimal valid 1x1 lossless WebP bytes (RIFF + WEBP + VP8L)
const TINY_WEBP_BASE64 = "UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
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
  console.log(`\nRunning MPC Questions Backend Tests against ${BASE_URL}\n`);
  const results = [];
  results.push(
    await runTest("GET /api/health returns 200 + R2/KV/Supabase/AI flags", async () => {
      const res = await fetch(`${BASE_URL}/api/health`);
      const body = await res.json();
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assert(body.status === "ok", `Expected status ok, got ${body.status}`);
      assert(body.r2 === true, "R2 binding should be true");
      assert(body.kv === true, "KV binding should be true");
      assert(body.supabase?.healthy === true, "Supabase should be healthy");
      assert(body.aiProviders && typeof body.aiProviders.gemini === "boolean", "Missing aiProviders flags");
      return `status=${body.status}, r2=${body.r2}, kv=${body.kv}, supabase=${body.supabase?.latencyMs}ms, ai=${JSON.stringify(body.aiProviders)}`;
    })
  );

  results.push(
    await runTest("GET /sitemap-index.xml, /llms.txt, /rss.xml return 200", async () => {
      const [sm, llms, rss] = await Promise.all([
        fetch(`${BASE_URL}/sitemap-index.xml`),
        fetch(`${BASE_URL}/llms.txt`),
        fetch(`${BASE_URL}/rss.xml`),
      ]);
      assert(sm.status === 200, `sitemap-index.xml returned ${sm.status}`);
      assert(llms.status === 200, `llms.txt returned ${llms.status}`);
      assert(rss.status === 200, `rss.xml returned ${rss.status}`);
      return `sitemap=${sm.status}, llms=${llms.status}, rss=${rss.status}`;
    })
  );

  results.push(
    await runTest("POST /api/ocr without Admin JWT rejects with 401/403", async () => {
      const res = await fetch(`${BASE_URL}/api/ocr`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: TINY_WEBP_BASE64 }),
      });
      assert(res.status === 401 || res.status === 403, `Expected 401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("POST /api/webhooks/paper-approved without Admin JWT rejects with 401/403", async () => {
      const res = await fetch(`${BASE_URL}/api/webhooks/paper-approved`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: "test-slug" }),
      });
      assert(res.status === 401 || res.status === 403, `Expected 401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("DELETE /api/admin/paper/:id without Admin JWT rejects with 401/403", async () => {
      const res = await fetch(`${BASE_URL}/api/admin/paper/00000000-0000-4000-8000-000000000001`, {
        method: "DELETE",
      });
      assert(res.status === 401 || res.status === 403, `Expected 401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("DELETE /api/admin/syllabus/:id without Admin JWT rejects with 401/403", async () => {
      const res = await fetch(`${BASE_URL}/api/admin/syllabus/00000000-0000-4000-8000-000000000001`, {
        method: "DELETE",
      });
      assert(res.status === 401 || res.status === 403, `Expected 401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("POST /upload/paper-page with invalid Turnstile token rejects with 400/401/403", async () => {
      const bytes = Buffer.from(TINY_WEBP_BASE64, "base64");
      const res = await fetch(`${BASE_URL}/upload/paper-page`, {
        method: "POST",
        headers: {
          "Content-Type": "image/webp",
          "X-Paper-Id": "00000000-0000-4000-8000-000000000001",
          "X-Page-Number": "1",
          "X-Turnstile-Token": "INVALID_TURNSTILE_TOKEN_123",
        },
        body: bytes,
      });
      assert([400, 401, 403].includes(res.status), `Expected 400/401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("POST /api/public/contact with invalid Turnstile token rejects with 400/401/403", async () => {
      const res = await fetch(`${BASE_URL}/api/public/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test Student",
          email: "student@example.com",
          reason: "feedback",
          message: "Backend security test",
          turnstileToken: "INVALID_TOKEN",
        }),
      });
      assert([400, 401, 403].includes(res.status), `Expected 400/401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("POST /upload/paper-page without Turnstile or Admin JWT rejects with 400/401/403", async () => {
      const fakeBytes = Buffer.from("NOT_A_REAL_IMAGE_PAYLOAD_123456");
      const res = await fetch(`${BASE_URL}/upload/paper-page`, {
        method: "POST",
        headers: {
          "Content-Type": "image/webp",
          "X-Paper-Id": "00000000-0000-4000-8000-000000000001",
          "X-Page-Number": "1",
        },
        body: fakeBytes,
      });
      assert([400, 401, 403].includes(res.status), `Expected 400/401/403, got ${res.status}`);
      return `HTTP ${res.status}`;
    })
  );

  results.push(
    await runTest("POST /api/rate-limit-check returns KV rate-limit headers & decrements", async () => {
      const r1 = await fetch(`${BASE_URL}/api/rate-limit-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_suite_ping" }),
      });
      const r2 = await fetch(`${BASE_URL}/api/rate-limit-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_suite_ping" }),
      });
      const rem1 = Number(r1.headers.get("x-ratelimit-remaining"));
      const rem2 = Number(r2.headers.get("x-ratelimit-remaining"));
      const limit = Number(r1.headers.get("x-ratelimit-limit"));
      assert(r1.status === 200 && r2.status === 200, "Expected 200 on rate-limit checks");
      assert(limit > 0 && Number.isFinite(rem1) && rem2 === rem1 - 1, `Unexpected rate limit headers: limit=${limit}, rem1=${rem1}, rem2=${rem2}`);
      return `limit=${limit}, remaining: ${rem1} -> ${rem2}`;
    })
  );

  const passed = results.filter(Boolean).length;
  const total = results.length;
  console.log(`\nSummary: ${passed}/${total} backend tests passed.`);
  if (passed !== total) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
