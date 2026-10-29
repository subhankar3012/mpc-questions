import fs from "node:fs";
import path from "node:path";
import { runMetadataTests } from "./metadata.test.js";
import { runHydrationLifecycleTests } from "./hydration-lifecycle.test.js";
import { runContentClassificationTests } from "./content-classification.test.js";
import { runRoutingTests } from "./routing-static-generation.test.js";
import { runSitemapTests } from "./sitemap.test.js";
import { runHeadersAndIndexNowTests } from "./headers-indexnow.test.js";

const OUTPUT_DIR = path.resolve("repair_output");
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

console.log("==================================================");
console.log("MPC Questions: Running Automated SEO & Quality Verification Suite");
console.log("==================================================");

const allTests = [
  ...runMetadataTests(),
  ...runHydrationLifecycleTests(),
  ...runContentClassificationTests(),
  ...runRoutingTests(),
  ...runSitemapTests(),
  ...runHeadersAndIndexNowTests()
];

let passCount = 0;
let defectCount = 0;
let unexpectedFailCount = 0;

for (const t of allTests) {
  if (t.passed) {
    passCount++;
    console.log(`[PASS] ${t.id}: ${t.name}`);
  } else if (t.isPreExistingDefect) {
    defectCount++;
    console.log(`[REPRODUCED DEFECT - ${t.relatedFindingId}] ${t.id}: ${t.name}`);
    console.log(`  Actual: ${t.actual}`);
  } else {
    unexpectedFailCount++;
    console.log(`[UNEXPECTED FAIL] ${t.id}: ${t.name}`);
    console.log(`  Actual: ${t.actual}`);
  }
}

console.log("==================================================");
console.log(`Total Automated Tests: ${allTests.length}`);
console.log(`Passing Tests: ${passCount}`);
console.log(`Remaining Pre-Existing Defects (Unaddressed Phases): ${defectCount}`);
console.log(`Unexpected Failures: ${unexpectedFailCount}`);
console.log("==================================================");

// Save structured JSON for report generation
fs.writeFileSync(
  path.join(OUTPUT_DIR, "phase5_test_results.json"),
  JSON.stringify(allTests, null, 2),
  "utf8"
);
console.log(`Saved structured test results to ${path.join(OUTPUT_DIR, "phase5_test_results.json")}`);
