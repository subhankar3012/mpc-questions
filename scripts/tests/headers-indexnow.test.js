import fs from "node:fs";
import path from "node:path";

export function runHeadersAndIndexNowTests() {
  const tests = [];

  // Test 1: HTML Cache-Control Directive in _headers (VAL-005)
  {
    const headersContent = fs.readFileSync("public/_headers", "utf8");
    const lines = headersContent.split("\n");
    let globalRuleCache = "";
    let isGlobalSection = false;

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed === "/*") {
        isGlobalSection = true;
      } else if (trimmed.startsWith("/") && trimmed !== "/*") {
        isGlobalSection = false;
      }
      if (isGlobalSection && trimmed.startsWith("Cache-Control:")) {
        globalRuleCache = trimmed.replace("Cache-Control:", "").trim();
      }
    }

    const hasNoStore = globalRuleCache.includes("no-store");

    tests.push({
      id: "HEAD-01",
      name: "HTML Cache-Control Header Policy",
      category: "Headers & Caching",
      relatedFindingId: "VAL-005",
      expected: "HTML documents should allow edge/browser caching with revalidation (e.g., 'public, max-age=0, must-revalidate') and not serve 'no-store'",
      actual: hasNoStore 
        ? `Global /* rule applies 'Cache-Control: ${globalRuleCache}' containing 'no-store' across all HTML documents`
        : `Cache-Control allows revalidation without no-store: ${globalRuleCache}`,
      passed: !hasNoStore,
      isPreExistingDefect: true,
      details: [`Applied Header: ${globalRuleCache}`]
    });
  }

  // Test 2: Asset Immutable Caching
  {
    const headersContent = fs.readFileSync("public/_headers", "utf8");
    const hasAssetCache = headersContent.includes("/assets/*") && headersContent.includes("immutable");

    tests.push({
      id: "HEAD-02",
      name: "Static Assets Immutable Caching Policy",
      category: "Headers & Caching",
      relatedFindingId: "N/A",
      expected: "/assets/* must have long-term immutable caching (max-age=31536000, immutable)",
      actual: hasAssetCache ? "Correctly configured with 1-year immutable caching" : "Missing immutable caching",
      passed: hasAssetCache,
      isPreExistingDefect: false,
      details: ["Rule: /assets/* -> public, max-age=31536000, immutable"]
    });
  }

  // Test 3: IndexNow Key File Deployment (VAL-006)
  {
    const publicFiles = fs.readdirSync("public");
    const keyFiles = publicFiles.filter(f => f.endsWith(".txt") && f !== "robots.txt" && f !== "ads.txt");
    const hasIndexNowKey = keyFiles.length > 0;

    tests.push({
      id: "INOW-01",
      name: "IndexNow Protocol Key File Deployment",
      category: "IndexNow",
      relatedFindingId: "VAL-006",
      expected: "An IndexNow verification key file (e.g., public/{key}.txt) must be present to enable instant Bingbot crawl dispatch",
      actual: hasIndexNowKey 
        ? `IndexNow key file found: ${keyFiles[0]}`
        : "Zero IndexNow key files found in public/ directory",
      passed: hasIndexNowKey,
      isPreExistingDefect: true,
      details: [`Found txt files in public: ${publicFiles.filter(f => f.endsWith('.txt')).join(', ')}`]
    });
  }

  return tests;
}
