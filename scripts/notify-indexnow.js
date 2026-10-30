#!/usr/bin/env node

/**
 * MPC Questions: IndexNow Automated URL Submission & Verification Script
 * Protocol Specification: https://www.indexnow.org/documentation
 *
 * Dispatches instant change notifications to IndexNow API (Bing, Yandex, Seznam, Naver).
 *
 * Usage:
 *   node scripts/notify-indexnow.js              # Runs safely in DRY-RUN mode (validates key, URLs, and JSON payload)
 *   node scripts/notify-indexnow.js --dry-run    # Explicit dry-run mode
 *   node scripts/notify-indexnow.js --submit     # Dispatches HTTP POST to IndexNow production API endpoint
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.resolve(ROOT_DIR, "public");
const DIST_DIR = path.resolve(ROOT_DIR, "dist");

const HOST = "mpcquestions.com";
const SITE_URL = `https://${HOST}`;
const INDEXNOW_API_ENDPOINTS = [
  "https://www.bing.com/indexnow",
  "https://api.indexnow.org/indexnow",
];

function resolveIndexNowKey() {
  const publicFiles = fs.readdirSync(PUBLIC_DIR);
  const keyFiles = publicFiles.filter(
    (f) => f.endsWith(".txt") && f !== "robots.txt" && f !== "ads.txt"
  );

  if (keyFiles.length === 0) {
    throw new Error("No IndexNow key verification file found in public/ directory.");
  }

  const keyFileName = keyFiles[0];
  const expectedKey = keyFileName.replace(/\.txt$/, "");
  const filePath = path.join(PUBLIC_DIR, keyFileName);
  const fileContent = fs.readFileSync(filePath, "utf8").trim();

  if (fileContent !== expectedKey) {
    throw new Error(
      `IndexNow key mismatch: file name '${keyFileName}' does not match file content '${fileContent}'.`
    );
  }

  return {
    key: expectedKey,
    keyFileName,
    keyLocation: `${SITE_URL}/${keyFileName}`,
  };
}

function extractSitemapUrls() {
  const sitemapPath = fs.existsSync(path.join(PUBLIC_DIR, "sitemap.xml"))
    ? path.join(PUBLIC_DIR, "sitemap.xml")
    : path.join(DIST_DIR, "sitemap.xml");

  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`sitemap.xml not found at ${sitemapPath}. Run static site generation first.`);
  }

  const content = fs.readFileSync(sitemapPath, "utf8");
  const locMatches = [...content.matchAll(/<loc>(.*?)<\/loc>/gi)];
  const urls = locMatches.map((m) => m[1].trim()).filter(Boolean);

  if (urls.length === 0) {
    throw new Error("Zero URLs parsed from sitemap.xml.");
  }

  return urls;
}

async function main() {
  const args = process.argv.slice(2);
  const isSubmitMode = args.includes("--submit");

  console.log("==================================================");
  console.log("MPC Questions — IndexNow Notification Utility");
  console.log("==================================================");

  // 1. Resolve and Validate IndexNow Key
  const { key, keyFileName, keyLocation } = resolveIndexNowKey();
  console.log(`[KEY] Found verification file: public/${keyFileName}`);
  console.log(`[KEY] Key Value:             ${key}`);
  console.log(`[KEY] Public Verification URL: ${keyLocation}`);

  // 2. Extract Canonical URLs from Sitemap
  const urlList = extractSitemapUrls();
  console.log(`[SITEMAP] Loaded ${urlList.length} canonical URLs for indexation.`);
  console.log(`[SITEMAP] Sample target:     ${urlList[0]}`);
  if (urlList.length > 1) {
    console.log(`[SITEMAP] Sample target:     ${urlList[1]}`);
  }

  // 3. Build RFC-compliant IndexNow Payload
  const payload = {
    host: HOST,
    key: key,
    keyLocation: keyLocation,
    urlList: urlList,
  };

  const payloadJson = JSON.stringify(payload, null, 2);
  const payloadBytes = Buffer.byteLength(payloadJson, "utf8");
  console.log(`[PAYLOAD] Constructed JSON payload (${payloadBytes} bytes, ${urlList.length} URLs).`);

  // 4. Submission / Dry-Run Execution
  if (!isSubmitMode) {
    console.log("--------------------------------------------------");
    console.log("[DRY-RUN MODE] Validation complete. ZERO network requests dispatched.");
    console.log("To submit URLs to the IndexNow protocol in production, execute:");
    console.log("  node scripts/notify-indexnow.js --submit");
    console.log("--------------------------------------------------");
    return;
  }

  console.log("--------------------------------------------------");
  console.log(`[SUBMIT MODE] Dispatching ${urlList.length} URLs to IndexNow network...`);

  let dispatched = false;
  for (const endpoint of INDEXNOW_API_ENDPOINTS) {
    try {
      console.log(`[SUBMIT] Trying endpoint: ${endpoint}`);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
        },
        body: JSON.stringify(payload),
      });

      console.log(`[RESPONSE] HTTP Status: ${response.status} ${response.statusText}`);

      if (response.status === 200 || response.status === 202) {
        console.log(`✓ Success! URLs submitted and acknowledged by ${endpoint}.`);
        dispatched = true;
        break;
      } else {
        const responseText = await response.text();
        console.warn(`[WARNING] Endpoint ${endpoint} returned:`, responseText);
      }
    } catch (err) {
      console.warn(`[WARN] Failed to connect to ${endpoint}:`, err.message);
    }
  }

  if (!dispatched) {
    console.error("[ERROR] Failed to dispatch URLs to any IndexNow endpoint.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[FATAL] IndexNow execution error:", err.message);
  process.exit(1);
});
