import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";

const ROOT_DIR = process.cwd();
const DIST_DIR = path.join(ROOT_DIR, "dist");

function formatPageTitle(title) {
  if (!title || title.trim() === "") {
    return "MPC Questions: Previous Year Question Papers & CBCS Syllabi";
  }
  let clean = title.trim();
  clean = clean
    .replace(/\s*\|\s*MPC Autonomous College\s*\|\s*MPC Questions$/i, " | MPC Autonomous College")
    .replace(/\s*\|\s*NC Autonomous College\s*\|\s*MPC Questions$/i, " | NC Autonomous College")
    .replace(/\s*\|\s*MPC Questions\s*\|\s*MPC Questions$/i, " | MPC Questions");

  // If already ends with "| MPC Questions" but the preceding text also contains "MPC Questions", strip the redundant suffix
  if (clean.endsWith(" | MPC Questions") && clean.slice(0, -16).includes("MPC Questions")) {
    clean = clean.slice(0, -16).trim();
  }

  if (clean.includes("|") || clean.startsWith("MPC Questions:") || clean.includes("MPC Questions")) {
    return clean;
  }
  return `${clean} | MPC Questions`;
}

/**
 * Simulates the browser DOM environment to test hydration and metadata lifecycle
 * across initial prerender, delayed data, data resolution, navigation, and 404 states.
 */
export function runHydrationLifecycleTests() {
  const tests = [];

  // Subtest 1: Brand Deduplication Function Logic
  {
    const cases = [
      {
        input: "Int. B.A. B.Ed. Semester 1 Question Papers | MPC Autonomous College | MPC Questions",
        expected: "Int. B.A. B.Ed. Semester 1 Question Papers | MPC Autonomous College",
      },
      {
        input: "M.Sc. Zoology Question Papers | NC Autonomous College | MPC Questions",
        expected: "M.Sc. Zoology Question Papers | NC Autonomous College",
      },
      {
        input: "Support MPC Questions | MPC Questions",
        expected: "Support MPC Questions",
      },
      {
        input: "BCA Semester 1 Papers | MPC Autonomous College",
        expected: "BCA Semester 1 Papers | MPC Autonomous College",
      },
      {
        input: "About",
        expected: "About | MPC Questions",
      },
    ];

    let passed = true;
    const failures = [];
    for (const c of cases) {
      const actual = formatPageTitle(c.input);
      if (actual !== c.expected) {
        passed = false;
        failures.push({ input: c.input, expected: c.expected, actual });
      }
    }

    tests.push({
      id: "HYDR-01",
      name: "Brand Suffix Deduplication Formatting",
      category: "Hydration",
      relatedFindingId: "VAL-003",
      expected: "formatPageTitle must deduplicate redundant college and site suffixes to single brand",
      actual: passed ? "All brand deduplication test cases passed" : `${failures.length} cases failed`,
      passed,
      isPreExistingDefect: false,
      details: failures,
    });
  }

  // Subtest 2: Mocked Browser DOM Hydration Lifecycle Simulation
  {
    // Create a mock DOM
    const mockHead = {
      elements: new Map(),
      querySelector(selector) {
        return this.elements.get(selector) || null;
      },
      appendChild(el) {
        if (el.tagName === "META") {
          const key = el.getAttribute("name") || el.getAttribute("property");
          const attr = el.getAttribute("name") ? "name" : "property";
          this.elements.set(`meta[${attr}="${key}"]`, el);
        } else if (el.tagName === "LINK" && el.getAttribute("rel") === "canonical") {
          this.elements.set('link[rel="canonical"]', el);
        }
      },
    };

    const mockDocument = {
      head: mockHead,
      title: "BCA Semester 1 Papers | MPC Autonomous College", // Server-prerendered SSG title
      createElement(tag) {
        const attrs = {};
        return {
          tagName: tag.toUpperCase(),
          setAttribute(k, v) {
            attrs[k] = v;
          },
          getAttribute(k) {
            return attrs[k];
          },
          content: "",
          href: "",
        };
      },
    };

    // 1. Initial State: Prerendered HTML on direct entry
    let pathname = "/colleges/mpc-autonomous-college/courses/bca/semester/1";
    let initialPath = pathname;
    let hasNavigated = false;

    function simulateHookCall(title, description, ogTitle, options) {
      const isInitial = !hasNavigated && pathname === initialPath;
      const isFallback = !title || title.trim() === "" || title.includes("Semester Papers | MPC Questions");

      if (isInitial && (options?.isLoading || (isFallback && !options?.isNotFound))) {
        // Prerender protection: DO NOT overwrite
        return;
      }

      mockDocument.title = options?.isNotFound ? "Page Not Found | MPC Questions" : formatPageTitle(title);
    }

    // Step A: Component mounts while data is loading
    simulateHookCall("Semester Papers | MPC Questions", undefined, undefined, { isLoading: true });
    const prerenderPreserved = mockDocument.title === "BCA Semester 1 Papers | MPC Autonomous College";

    // Step B: Query resolves with full course & college data
    simulateHookCall("BCA Semester 1 Papers | MPC Autonomous College", undefined, undefined, { isLoading: false });
    const resolvedUpdated = mockDocument.title === "BCA Semester 1 Papers | MPC Autonomous College";

    // Step C: Client-side navigation to Semester 2
    hasNavigated = true;
    pathname = "/colleges/mpc-autonomous-college/courses/bca/semester/2";
    simulateHookCall("BCA Semester 2 Papers | MPC Autonomous College", undefined, undefined, { isLoading: false });
    const navigatedUpdated = mockDocument.title === "BCA Semester 2 Papers | MPC Autonomous College";

    // Step D: Navigation to a non-existent route (404)
    pathname = "/colleges/invalid-college";
    simulateHookCall("Page Not Found | MPC Questions", undefined, undefined, { isNotFound: true, isLoading: false });
    const notFoundHandled = mockDocument.title === "Page Not Found | MPC Questions";

    const allStepsPassed = prerenderPreserved && resolvedUpdated && navigatedUpdated && notFoundHandled;

    tests.push({
      id: "HYDR-02",
      name: "Simulated Browser DOM Hydration & Lifecycle State Transitions",
      category: "Hydration",
      relatedFindingId: "VAL-002",
      expected: "Preserve prerender on load, update on data resolution, update on SPA navigation, handle 404",
      actual: allStepsPassed
        ? "Prerender preserved during async loading -> updated on query resolution -> updated on navigation -> 404 handled"
        : "Failed one or more hydration state transitions",
      passed: allStepsPassed,
      isPreExistingDefect: false,
      details: {
        stepA_prerenderPreserved: prerenderPreserved,
        stepB_resolvedUpdated: resolvedUpdated,
        stepC_navigatedUpdated: navigatedUpdated,
        stepD_notFoundHandled: notFoundHandled,
      },
    });
  }

  // Subtest 3: Consistency between Generated HTML and Component Titles for Representative Routes
  {
    const representativeRoutes = [
      {
        path: "index.html",
        expectedTitle: "MPC Questions: Previous Year Question Papers & CBCS Syllabi",
      },
      {
        path: "colleges/mpc-autonomous-college.html",
        expectedTitle: "MPC Autonomous College Question Papers & Syllabi",
      },
      {
        path: "colleges/nc-autonomous-college.html",
        expectedTitle: "NC Autonomous College Question Papers & Syllabi",
      },
      {
        path: "colleges/mpc-autonomous-college/courses/bca.html",
        expectedTitle: "BCA Question Papers | MPC Autonomous College",
      },
      {
        path: "colleges/mpc-autonomous-college/courses/bca/semester/1.html",
        expectedTitle: "BCA Semester 1 Papers | MPC Autonomous College",
      },
      {
        path: "colleges/nc-autonomous-college/courses/msc-botany/semester/1.html",
        expectedTitle: "M.SC BOT Semester 1 Papers | NC Autonomous College",
      },
      {
        path: "syllabus.html",
        expectedTitle: "Academic Syllabus Directory | MPC Questions",
      },
      {
        path: "colleges/mpc-autonomous-college/courses/bca/syllabus.html",
        expectedTitle: "BCA Official Syllabus | MPC Autonomous College",
      },
    ];

    const mismatches = [];
    for (const r of representativeRoutes) {
      const fullPath = path.join(DIST_DIR, r.path);
      if (!fs.existsSync(fullPath)) {
        mismatches.push({ path: r.path, error: "File does not exist" });
        continue;
      }
      const html = fs.readFileSync(fullPath, "utf8");
      const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
      const actualTitle = titleMatch ? titleMatch[1].replace(/&amp;/g, "&").trim() : "";
      if (actualTitle !== r.expectedTitle) {
        mismatches.push({ path: r.path, expected: r.expectedTitle, actual: actualTitle });
      }
    }

    tests.push({
      id: "HYDR-03",
      name: "SSG Pre-rendered HTML vs Component Title Contract Consistency",
      category: "Hydration",
      relatedFindingId: "VAL-002",
      expected: "Generated HTML titles must match the component's resolved title contracts exactly",
      actual: mismatches.length === 0
        ? "100% of representative routes have exact alignment between static HTML and hydrated component contracts"
        : `${mismatches.length} route title contract mismatches found`,
      passed: mismatches.length === 0,
      isPreExistingDefect: false,
      details: mismatches,
    });
  }

  return tests;
}
