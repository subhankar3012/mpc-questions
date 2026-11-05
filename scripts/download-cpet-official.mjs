import fs from "fs";
import path from "path";

const TARGET_DIR = path.resolve("data/competitive-archive/02-odisha-pg-entrances/cpet-odisha");
const MANIFEST_PATH = path.resolve("data/competitive-archive/manifest.json");

// Priority subjects for CPET
const KEY_SUBJECT_KEYWORDS = [
  "computer", "commerce", "physics", "chemistry", "mathematics", "math",
  "botany", "zoology", "economics", "history", "political", "english",
  "odia", "education", "biotechnology", "geography", "statistics", "geology"
];

function sanitizeFilename(str) {
  return str.replace(/[^a-zA-Z0-9_\-\.]/g, "_").replace(/__+/g, "_");
}

async function run() {
  if (!fs.existsSync(TARGET_DIR)) {
    fs.mkdirSync(TARGET_DIR, { recursive: true });
  }

  let manifest = [];
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
    } catch {
      manifest = [];
    }
  }

  const years = [2023, 2022, 2021];
  let totalDownloaded = 0;

  for (const yr of years) {
    console.log(`\n========================================`);
    console.log(`Fetching SAMS CPET Official Papers for Year: ${yr}`);
    console.log(`========================================`);

    try {
      const res = await fetch("https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx/FillAllNotice", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ Year: String(yr) })
      });
      const data = await res.json();
      const list = data.d || [];
      console.log(`Found ${list.length} records for ${yr}`);

      for (const item of list) {
        const headline = (item.vch_News_Headline || "").trim();
        const docName = (item.vch_Document_Name || "").trim();

        if (!docName) continue;

        // Check if subject matches key subjects
        const lower = headline.toLowerCase();
        const isMatch = KEY_SUBJECT_KEYWORDS.some(kw => lower.includes(kw));
        if (!isMatch) continue;

        // Standardized clean filename
        const subjectClean = headline
          .replace(/[()\/]/g, " ")
          .replace(/\s+/g, "-")
          .replace(/-+/g, "-")
          .trim();
        const targetFilename = `CPET-${yr}-${subjectClean}-Question-Paper.pdf`;
        const targetPath = path.join(TARGET_DIR, targetFilename);

        // Download if not already downloaded
        if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 1000) {
          console.log(`[SKIP - Already exists] ${targetFilename}`);
          continue;
        }

        const downloadUrl = `https://pg.samsodisha.gov.in/DocumentDownload.ashx?clsid=3&YearId=${yr}&id=${encodeURIComponent(docName)}`;
        try {
          const dlRes = await fetch(downloadUrl, {
            headers: {
              "User-Agent": "Mozilla/5.0",
              "Referer": "https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx"
            }
          });

          if (!dlRes.ok) {
            console.warn(`[FAIL ${dlRes.status}] ${headline} (${docName})`);
            continue;
          }

          const buf = Buffer.from(await dlRes.arrayBuffer());
          // Verify PDF magic header (%PDF-)
          if (buf.length < 500 || buf.slice(0, 4).toString("utf-8") !== "%PDF") {
            console.warn(`[FAIL - Not a PDF] ${headline} (${docName}) size=${buf.length}`);
            continue;
          }

          fs.writeFileSync(targetPath, buf);
          console.log(`[SUCCESS] Saved ${targetFilename} (${Math.round(buf.length / 1024)} KB)`);
          totalDownloaded++;

          // Update manifest
          const entry = {
            id: `cpet-${yr}-${subjectClean.toLowerCase()}`,
            exam_name: "CPET (Odisha Common PG Entrance Test)",
            category: "02-odisha-pg-entrances",
            sub_category: "cpet-odisha",
            subject: headline,
            year: yr,
            file_name: targetFilename,
            relative_path: `data/competitive-archive/02-odisha-pg-entrances/cpet-odisha/${targetFilename}`,
            file_size_kb: Math.round(buf.length / 1024),
            source: "SAMS Odisha Official (pg.samsodisha.gov.in)",
            verified: true,
            downloaded_at: new Date().toISOString()
          };

          // Deduplicate manifest
          manifest = manifest.filter(m => m.id !== entry.id);
          manifest.push(entry);

          // Small delay to be polite to govt server
          await new Promise(r => setTimeout(r, 200));
        } catch (err) {
          console.error(`[ERROR] Downloading ${headline}:`, err.message);
        }
      }
    } catch (e) {
      console.error(`[ERROR] Fetching list for ${yr}:`, e.message);
    }
  }

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`\n========================================`);
  console.log(`Batch Download Complete! Total new PDFs downloaded: ${totalDownloaded}`);
  console.log(`Total items in manifest: ${manifest.length}`);
  console.log(`========================================`);
}

run();
