import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ARCHIVE_DIR = path.join(ROOT_DIR, 'data', 'competitive-archive');
const MANIFEST_PATH = path.join(ARCHIVE_DIR, 'manifest.json');

const CPET_DIR = path.join(ARCHIVE_DIR, '02-odisha-pg-entrances', 'cpet-odisha');
const JEE_ADV_DIR = path.join(ARCHIVE_DIR, '01-national-ug-entrances', 'jee-advanced');

// Extended high-intent subject list for CPET
const CPET_PRIORITY_SUBJECTS = [
  'computer', 'mca', 'physics', 'chemistry', 'mathematics', 'math',
  'botany', 'zoology', 'commerce', 'economics', 'history', 'political',
  'english', 'odia', 'education', 'biotechnology', 'geography', 'statistics',
  'geology', 'psychology', 'sociology', 'philosophy', 'anthropology',
  'law', 'public administration', 'home science', 'environmental science',
  'microbiology', 'life science', 'journalism', 'mass communication', 'sanskrit'
];

function sanitizeFilename(str) {
  return str.replace(/[^a-zA-Z0-9_\-\.]/g, '_').replace(/__+/g, '_');
}

async function fetchCpetOfficialList(year) {
  try {
    const res = await fetch('https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx/FillAllNotice', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Referer': 'https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx',
        'User-Agent': 'Mozilla/5.0'
      },
      body: JSON.stringify({ Year: String(year) })
    });
    const data = await res.json();
    return data.d || [];
  } catch (err) {
    console.error(`Error fetching CPET list for ${year}:`, err.message);
    return [];
  }
}

async function downloadCpetFile(year, item) {
  const headline = (item.vch_News_Headline || '').trim();
  let docName = (item.vch_Document_Name || '').trim();
  if (!docName) return null;

  // Fix known SAMS missing .pdf extension
  if (!docName.toLowerCase().endsWith('.pdf')) {
    docName += '.pdf';
  }

  const headlineLower = headline.toLowerCase();
  const isMatch = CPET_PRIORITY_SUBJECTS.some(kw => headlineLower.includes(kw));
  if (!isMatch) return null;

  const subjectClean = headline
    .replace(/[()\/]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();

  const filename = `CPET-${year}-${subjectClean}-Question-Paper.pdf`;
  const targetPath = path.join(CPET_DIR, filename);

  if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 1000) {
    console.log(`[SKIP - Already exists] ${filename}`);
    return {
      filename,
      targetPath,
      subject: headline,
      sizeKb: Math.round(fs.statSync(targetPath).size / 1024),
      year
    };
  }

  const encodedDoc = encodeURIComponent(docName);
  const dlUrl = `https://pg.samsodisha.gov.in/DocumentDownload.ashx?clsid=3&YearId=${year}&id=${encodedDoc}`;

  console.log(`[FETCHING CPET] ${filename}...`);
  try {
    const res = await fetch(dlUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Referer': 'https://pg.samsodisha.gov.in/PrevYrQuestionPaper.aspx'
      },
      signal: AbortSignal.timeout(25000)
    });

    if (!res.ok) {
      console.error(`[FAIL] HTTP ${res.status} for ${filename}`);
      return null;
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(0, 4).toString('ascii') !== '%PDF') {
      console.error(`[INVALID] Not a valid PDF: ${filename}`);
      return null;
    }

    fs.writeFileSync(targetPath, buf);
    const sizeKb = Math.round(buf.length / 1024);
    console.log(`[SAVED CPET] ${filename} (${sizeKb} KB)`);
    return {
      filename,
      targetPath,
      subject: headline,
      sizeKb,
      year
    };
  } catch (e) {
    console.error(`[ERR] ${filename}: ${e.message}`);
    return null;
  }
}

// Download official JEE Advanced papers from jeeadv.ac.in
async function downloadJeeAdvPapers() {
  fs.mkdirSync(JEE_ADV_DIR, { recursive: true });
  const results = [];

  // 2015 to 2024
  for (let year = 2024; year >= 2015; year--) {
    const papers = [
      { num: 1, rel: year >= 2019 ? `past_qps/${year}_1_English.pdf` : `past_qps/${year}_1.pdf` },
      { num: 2, rel: year >= 2019 ? `past_qps/${year}_2_English.pdf` : `past_qps/${year}_2.pdf` }
    ];

    for (const p of papers) {
      const filename = `JEE-Advanced-${year}-Official-Paper-${p.num}.pdf`;
      const targetPath = path.join(JEE_ADV_DIR, filename);

      if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 1000) {
        console.log(`[SKIP - Already exists] ${filename}`);
        results.push({
          id: `jee-advanced-${year}-paper-${p.num}`,
          exam_name: "JEE Advanced (IIT Entrance Examination)",
          category: "01-national-ug-entrances",
          sub_category: "jee-advanced",
          subject: `JEE Advanced ${year} Paper ${p.num} (English)`,
          year,
          file_name: filename,
          relative_path: path.relative(ROOT_DIR, targetPath).replace(/\\/g, '/'),
          file_size_kb: Math.round(fs.statSync(targetPath).size / 1024),
          source: "IIT JEE (Advanced) Official (jeeadv.ac.in)",
          verified: true,
          downloaded_at: new Date().toISOString()
        });
        continue;
      }

      const url = `https://jeeadv.ac.in/${p.rel}`;
      console.log(`[FETCHING JEE ADV] ${filename} from ${url}...`);

      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(20000)
        });

        if (!res.ok) {
          console.error(`[FAIL] HTTP ${res.status} for ${filename}`);
          continue;
        }

        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.subarray(0, 4).toString('ascii') !== '%PDF') {
          console.error(`[INVALID] Not a PDF: ${filename}`);
          continue;
        }

        fs.writeFileSync(targetPath, buf);
        const sizeKb = Math.round(buf.length / 1024);
        console.log(`[SAVED JEE ADV] ${filename} (${sizeKb} KB)`);

        results.push({
          id: `jee-advanced-${year}-paper-${p.num}`,
          exam_name: "JEE Advanced (IIT Entrance Examination)",
          category: "01-national-ug-entrances",
          sub_category: "jee-advanced",
          subject: `JEE Advanced ${year} Paper ${p.num} (English)`,
          year,
          file_name: filename,
          relative_path: path.relative(ROOT_DIR, targetPath).replace(/\\/g, '/'),
          file_size_kb: sizeKb,
          source: "IIT JEE (Advanced) Official (jeeadv.ac.in)",
          verified: true,
          downloaded_at: new Date().toISOString()
        });
      } catch (err) {
        console.error(`[ERR] ${filename}: ${err.message}`);
      }
      await new Promise(r => setTimeout(r, 400));
    }
  }

  return results;
}

async function run() {
  console.log('=== STARTING CLEAN OFFICIAL ARCHIVE EXPANSION ===\n');

  let manifest = [];
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    } catch {
      manifest = [];
    }
  }

  // 1. Download official JEE Advanced papers
  console.log('--- Phase A: Official JEE Advanced (IIT) Papers (2015-2024) ---');
  const jeeAdvResults = await downloadJeeAdvPapers();
  for (const r of jeeAdvResults) {
    const idx = manifest.findIndex(m => m.relative_path === r.relative_path);
    if (idx >= 0) manifest[idx] = r;
    else manifest.push(r);
  }
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');

  // 2. Download all available SAMS Odisha CPET papers across 2024, 2023, 2022, 2021, 2020
  console.log('\n--- Phase B: Official SAMS Odisha CPET (2020-2024) ---');
  fs.mkdirSync(CPET_DIR, { recursive: true });

  const cpetYears = [2024, 2023, 2022, 2021, 2020];
  let cpetNewDownloads = 0;

  for (const yr of cpetYears) {
    console.log(`\nFetching SAMS CPET notices for year ${yr}...`);
    const list = await fetchCpetOfficialList(yr);
    console.log(`Received ${list.length} subject entries for ${yr}`);

    for (const item of list) {
      const downloaded = await downloadCpetFile(yr, item);
      if (downloaded) {
        const id = `cpet-${yr}-${downloaded.filename.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        const entry = {
          id,
          exam_name: "CPET (Odisha Common PG Entrance Test)",
          category: "02-odisha-pg-entrances",
          sub_category: "cpet-odisha",
          subject: downloaded.subject,
          year: yr,
          file_name: downloaded.filename,
          relative_path: path.relative(ROOT_DIR, downloaded.targetPath).replace(/\\/g, '/'),
          file_size_kb: downloaded.sizeKb,
          source: "SAMS Odisha Official (pg.samsodisha.gov.in)",
          verified: true,
          downloaded_at: new Date().toISOString()
        };

        const idx = manifest.findIndex(m => m.relative_path === entry.relative_path);
        if (idx >= 0) manifest[idx] = entry;
        else manifest.push(entry);

        cpetNewDownloads++;
        fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
      }
      await new Promise(r => setTimeout(r, 400));
    }
  }

  console.log(`\n========================================`);
  console.log(`CLEAN OFFICIAL EXPANSION COMPLETE!`);
  console.log(`Total verified clean items in manifest: ${manifest.length}`);
  console.log(`========================================\n`);
}

run();
