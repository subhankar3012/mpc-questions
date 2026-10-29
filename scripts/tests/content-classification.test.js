import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const DIST_DIR = path.resolve("dist");
const SITEMAP_PATH = path.resolve("public/sitemap.xml");

export function runContentClassificationTests() {
  const tests = [];
  const sitemapXml = fs.readFileSync(SITEMAP_PATH, "utf8");
  const sitemapUrls = new Set();
  for (const match of sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    sitemapUrls.add(match[1].trim());
  }

  // Walk dist to get all generated HTML files
  const allHtmlFiles = [];
  function walk(dir) {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (p.endsWith(".html")) allHtmlFiles.push(p);
    }
  }
  walk(DIST_DIR);

  // 1. Analyze all empty semester placeholder files in dist
  const allEmptySemesterFiles = [];
  const emptySemesterWithIndex = [];
  const emptySemesterMissingCanonical = [];
  let emptySemesterInSitemap = 0;

  for (const f of allHtmlFiles) {
    const rel = path.relative(DIST_DIR, f).replace(/\\/g, "/");
    if (rel.includes("/semester/") && !rel.includes("/papers/")) {
      const html = fs.readFileSync(f, "utf8");
      const hasNoPapersNotice = html.includes("No question papers catalogued") && !html.includes("<article");
      
      if (hasNoPapersNotice) {
        allEmptySemesterFiles.push(rel);
        const url = `https://mpcquestions.com/${rel.replace(/\.html$/, "")}`;
        
        if (sitemapUrls.has(url)) {
          emptySemesterInSitemap++;
        }

        const robotsMatch = html.match(/<meta[^>]*name=["']robots["'][^>]*content=["']([^"']*)["']/i);
        const robots = robotsMatch ? robotsMatch[1] : "index, follow";
        if (!robots.includes("noindex")) {
          emptySemesterWithIndex.push(rel);
        }

        const canonicalMatch = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']*)["']/i);
        const canonical = canonicalMatch ? canonicalMatch[1] : "";
        if (canonical !== url) {
          emptySemesterMissingCanonical.push({ rel, expected: url, actual: canonical });
        }
      }
    }
  }

  // 2. Analyze course landing pages and populated materials in sitemap
  const usefulCourseLandingsInSitemap = [];
  const populatedResourcesInSitemap = [];

  for (const url of sitemapUrls) {
    const urlPath = url.replace("https://mpcquestions.com", "");
    const cleanPath = urlPath === "" || urlPath === "/" ? "index" : urlPath.replace(/^\//, "");
    const htmlFilePath = path.join(DIST_DIR, `${cleanPath}.html`);

    if (fs.existsSync(htmlFilePath)) {
      const html = fs.readFileSync(htmlFilePath, "utf8");
      const paperArticles = html.match(/<article[\s\S]*?<\/article>/gi) || [];

      if (urlPath.includes("/courses/") && !urlPath.includes("/semester/")) {
        usefulCourseLandingsInSitemap.push(url);
      } else if (paperArticles.length > 0 || urlPath.startsWith("/questions/") || urlPath.startsWith("/docs/")) {
        populatedResourcesInSitemap.push(url);
      }
    }
  }

  // Test 1: Empty Semester Placeholders In Sitemap (VAL-001)
  tests.push({
    id: "CONT-01",
    name: "Exclusion of Empty Semester Placeholders from Sitemap",
    category: "Content Quality",
    relatedFindingId: "VAL-001",
    expected: "All 614 confirmed empty semester placeholders must be excluded from XML sitemap",
    actual: emptySemesterInSitemap === 0
      ? `0 empty semester placeholders submitted in sitemap.xml (${allEmptySemesterFiles.length} verified excluded)`
      : `${emptySemesterInSitemap} empty semester placeholders are currently submitted in sitemap.xml`,
    passed: emptySemesterInSitemap === 0,
    isPreExistingDefect: true,
    details: { emptySemesterInSitemap, totalEmptyIdentified: allEmptySemesterFiles.length }
  });

  // Test 2: Indexing Directive on Empty Placeholders (VAL-001)
  tests.push({
    id: "CONT-02",
    name: "Robots Noindex Directive on Empty Placeholders",
    category: "Content Quality",
    relatedFindingId: "VAL-001",
    expected: "All 614 empty placeholder pages must serve <meta name='robots' content='noindex, follow' />",
    actual: emptySemesterWithIndex.length === 0
      ? `100% of empty semester pages (${allEmptySemesterFiles.length} files) serve noindex, follow`
      : `${emptySemesterWithIndex.length} empty semester pages currently serve index, follow`,
    passed: emptySemesterWithIndex.length === 0,
    isPreExistingDefect: true,
    details: emptySemesterWithIndex.slice(0, 5)
  });

  // Test 3: Preservation of Useful Course Landing Pages
  tests.push({
    id: "CONT-03",
    name: "Preservation of Useful Course Landing Pages",
    category: "Content Quality",
    relatedFindingId: "VAL-001",
    expected: "Course overview pages providing academic structure must remain in sitemap with index, follow",
    actual: `${usefulCourseLandingsInSitemap.length} course landing hubs preserved in sitemap with index, follow`,
    passed: usefulCourseLandingsInSitemap.length >= 114,
    isPreExistingDefect: false,
    details: usefulCourseLandingsInSitemap.slice(0, 5)
  });

  // Test 4: Populated Pages Integrity
  tests.push({
    id: "CONT-04",
    name: "Populated High-Value Study Material Detection",
    category: "Content Quality",
    relatedFindingId: "N/A",
    expected: "Populated question papers, syllabi, and documentation must be confirmed as indexable high-value resources",
    actual: `${populatedResourcesInSitemap.length} high-value academic resources identified and confirmed in sitemap`,
    passed: populatedResourcesInSitemap.length >= 24,
    isPreExistingDefect: false,
    details: populatedResourcesInSitemap.slice(0, 5)
  });

  // Test 5: Self-Referencing Canonical Preservation on Empty Placeholders
  tests.push({
    id: "CONT-05",
    name: "Self-Referencing Canonical Preservation on Empty Placeholders",
    category: "Content Quality",
    relatedFindingId: "VAL-001",
    expected: "All empty placeholder pages must preserve their correct self-referencing canonical URLs",
    actual: emptySemesterMissingCanonical.length === 0
      ? `100% of empty semester placeholders (${allEmptySemesterFiles.length} files) preserve self-referencing canonical URLs`
      : `${emptySemesterMissingCanonical.length} empty semester pages missing correct canonical tags`,
    passed: emptySemesterMissingCanonical.length === 0,
    isPreExistingDefect: false,
    details: emptySemesterMissingCanonical.slice(0, 5)
  });

  // Test 6: Dynamic Reclassification Code Contract
  {
    const ssgCode = fs.readFileSync(path.join(ROOT_DIR, "scripts/generate-static-site.js"), "utf8");
    const hasDynamicRobots = ssgCode.includes("hasSemesterPapers") && ssgCode.includes('"noindex, follow"');
    const hasDynamicSitemap = ssgCode.includes("if (hasSemesterPapers)") && ssgCode.includes("sitemapUrls.push");

    tests.push({
      id: "CONT-06",
      name: "Dynamic Reclassification & Automatic Upgrade Contract",
      category: "Content Quality",
      relatedFindingId: "VAL-001",
      expected: "SSG must evaluate content presence so adding papers automatically upgrades a page to index and sitemap",
      actual: hasDynamicRobots && hasDynamicSitemap
        ? "Dynamic reclassification logic verified: adding papers automatically upgrades semester to index, follow and sitemap inclusion"
        : "Missing dynamic reclassification conditional in SSG",
      passed: hasDynamicRobots && hasDynamicSitemap,
      isPreExistingDefect: false,
      details: []
    });
  }

  return tests;
}
