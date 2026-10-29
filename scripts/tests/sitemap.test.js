import fs from "node:fs";
import path from "node:path";

const SITEMAP_PATH = path.resolve("public/sitemap.xml");
const DIST_DIR = path.resolve("dist");

export function runSitemapTests() {
  const tests = [];
  const sitemapXml = fs.readFileSync(SITEMAP_PATH, "utf8");

  // Test 1: Valid XML Structure
  {
    const hasOpening = sitemapXml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    const hasClosing = sitemapXml.includes("</urlset>");
    const isValid = hasOpening && hasClosing;

    tests.push({
      id: "SMAP-01",
      name: "Sitemap XML Syntax & Structure",
      category: "Sitemap",
      relatedFindingId: "N/A",
      expected: "sitemap.xml must have valid XML declaration and urlset structure",
      actual: isValid ? "Valid XML urlset with standard schema" : "Malformed XML",
      passed: isValid,
      isPreExistingDefect: false,
      details: [`Opening tag present: ${hasOpening}`, `Closing tag present: ${hasClosing}`]
    });
  }

  // Parse URLs
  const urls = [];
  for (const match of sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    urls.push(match[1].trim());
  }

  // Test 2: Duplicate URLs in Sitemap
  {
    const urlSet = new Set();
    const duplicates = [];
    for (const u of urls) {
      if (urlSet.has(u)) {
        duplicates.push(u);
      }
      urlSet.add(u);
    }

    tests.push({
      id: "SMAP-02",
      name: "Sitemap URL Uniqueness",
      category: "Sitemap",
      relatedFindingId: "N/A",
      expected: "Zero duplicate <loc> entries in sitemap.xml",
      actual: duplicates.length === 0 ? `All ${urls.length} sitemap URLs are unique` : `${duplicates.length} duplicate URLs found`,
      passed: duplicates.length === 0,
      isPreExistingDefect: false,
      details: duplicates.slice(0, 5)
    });
  }

  // Test 3: Canonical Hostname & HTTPS Standard
  {
    const badHosts = urls.filter(u => !u.startsWith("https://mpcquestions.com"));

    tests.push({
      id: "SMAP-03",
      name: "Canonical Protocol & Hostname Consistency",
      category: "Sitemap",
      relatedFindingId: "N/A",
      expected: "100% of sitemap URLs must begin with 'https://mpcquestions.com'",
      actual: badHosts.length === 0 ? "100% conform to https://mpcquestions.com" : `${badHosts.length} URLs have invalid hostname/protocol`,
      passed: badHosts.length === 0,
      isPreExistingDefect: false,
      details: badHosts.slice(0, 5)
    });
  }

  // Test 4: Trailing Slash Consistency
  {
    const trailingSlashIssues = urls.filter(u => u !== "https://mpcquestions.com/" && u.endsWith("/"));

    tests.push({
      id: "SMAP-04",
      name: "Sitemap Trailing Slash Uniformity",
      category: "Sitemap",
      relatedFindingId: "N/A",
      expected: "Subpaths must strictly follow clean URL convention without trailing slash",
      actual: trailingSlashIssues.length === 0 ? "All URLs strictly follow clean path standard" : `${trailingSlashIssues.length} URLs contain unintended trailing slash`,
      passed: trailingSlashIssues.length === 0,
      isPreExistingDefect: false,
      details: trailingSlashIssues.slice(0, 5)
    });
  }

  // Test 5: Soft-404 Empty Placeholder URLs In Sitemap (VAL-001)
  {
    const emptyPlaceholders = [];
    for (const u of urls) {
      const urlPath = u.replace("https://mpcquestions.com", "");
      if (urlPath.includes("/semester/") && !urlPath.includes("/papers/")) {
        const cleanPath = urlPath.replace(/^\//, "");
        const filePath = path.join(DIST_DIR, `${cleanPath}.html`);
        if (fs.existsSync(filePath)) {
          const html = fs.readFileSync(filePath, "utf8");
          if (html.includes("No question papers catalogued") && !html.includes("<article")) {
            emptyPlaceholders.push(u);
          }
        }
      }
    }

    tests.push({
      id: "SMAP-05",
      name: "Sitemap Soft-404 Contamination Check",
      category: "Sitemap",
      relatedFindingId: "VAL-001",
      expected: "Sitemap must not contain empty semester pages displaying 'No question papers catalogued yet'",
      actual: emptyPlaceholders.length === 0
        ? "0 empty placeholder pages in sitemap.xml (soft-404 contamination eliminated)"
        : `${emptyPlaceholders.length} empty semester placeholder pages are actively submitted in sitemap.xml`,
      passed: emptyPlaceholders.length === 0,
      isPreExistingDefect: true,
      details: emptyPlaceholders.slice(0, 5)
    });
  }

  // Test 6: Essential Routes Inclusion
  {
    const essentialRoutes = [
      "https://mpcquestions.com/",
      "https://mpcquestions.com/questions",
      "https://mpcquestions.com/courses",
      "https://mpcquestions.com/colleges",
      "https://mpcquestions.com/syllabus",
      "https://mpcquestions.com/about",
      "https://mpcquestions.com/contact",
      "https://mpcquestions.com/donate"
    ];
    const missing = essentialRoutes.filter(r => !urls.includes(r));

    tests.push({
      id: "SMAP-06",
      name: "Essential Institutional Routes Coverage",
      category: "Sitemap",
      relatedFindingId: "N/A",
      expected: "All core institutional hub and navigation pages must be in sitemap",
      actual: missing.length === 0 ? "All 8 essential institutional routes are present" : `Missing: ${missing.join(", ")}`,
      passed: missing.length === 0,
      isPreExistingDefect: false,
      details: missing
    });
  }

  return tests;
}
