import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ARCHIVE_DIR = path.join(ROOT_DIR, 'data', 'competitive-archive');
const MANIFEST_PATH = path.join(ARCHIVE_DIR, 'manifest.json');
const RESOLVED_PATH = 'C:\\Users\\91809\\.gemini\\antigravity\\brain\\1ef37e90-4092-406b-a764-1d064cb4f542\\scratch\\neet_jee_resolved.json';

async function downloadFile(item, targetDir, filename) {
  fs.mkdirSync(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, filename);

  if (fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    if (stat.size > 1000) {
      console.log(`[SKIP] Already exists: ${filename} (${Math.round(stat.size / 1024)} KB)`);
      return {
        filename,
        targetPath,
        sizeKb: Math.round(stat.size / 1024)
      };
    }
  }

  console.log(`[DOWNLOADING] ${filename} from ${item.pdfUrl}...`);
  try {
    const res = await fetch(item.pdfUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Referer': item.viewerUrl
      },
      signal: AbortSignal.timeout(30000)
    });

    if (!res.ok) {
      console.error(`[FAIL] HTTP ${res.status} for ${filename}`);
      return null;
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.subarray(0, 4).toString('ascii') !== '%PDF') {
      console.error(`[INVALID] Not a PDF: ${filename}`);
      return null;
    }

    fs.writeFileSync(targetPath, buf);
    const sizeKb = Math.round(buf.length / 1024);
    console.log(`[SAVED] ${filename} (${sizeKb} KB)`);
    return {
      filename,
      targetPath,
      sizeKb
    };
  } catch (e) {
    console.error(`[ERR] ${filename}: ${e.message}`);
    return null;
  }
}

async function run() {
  if (!fs.existsSync(RESOLVED_PATH)) {
    console.error(`Cannot find ${RESOLVED_PATH}`);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(RESOLVED_PATH, 'utf8'));
  let manifest = [];
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    } catch {
      manifest = [];
    }
  }

  console.log(`Processing ${data.neet.length} NEET papers and ${data.jee.length} JEE Main papers...`);

  // Download NEET
  for (let i = 0; i < data.neet.length; i++) {
    const item = data.neet[i];
    // extract clean code or set from viewerUrl slug
    const parts = item.viewerUrl.split('/');
    const codeMatch = parts[parts.length - 2] || `paper-${i + 1}`;
    const cleanCode = codeMatch.replace(/^neet-/, '').toUpperCase();
    const filename = `NEET-UG-${item.year}-Official-Paper-${cleanCode}.pdf`;
    const targetDir = path.join(ARCHIVE_DIR, '01-national-ug-entrances', 'neet-ug');

    const result = await downloadFile(item, targetDir, filename);
    if (result) {
      const manifestEntry = {
        id: `neet-ug-${item.year}-${cleanCode.toLowerCase()}`,
        exam_name: "NEET UG (National Eligibility cum Entrance Test)",
        category: "01-national-ug-entrances",
        sub_category: "neet-ug",
        subject: `NEET UG ${cleanCode} Question Paper`,
        year: item.year,
        file_name: filename,
        relative_path: path.relative(ROOT_DIR, result.targetPath).replace(/\\/g, '/'),
        file_size_kb: result.sizeKb,
        source: "NTA / Verified Repository",
        verified: true,
        downloaded_at: new Date().toISOString()
      };
      const idx = manifest.findIndex(m => m.relative_path === manifestEntry.relative_path);
      if (idx >= 0) manifest[idx] = manifestEntry;
      else manifest.push(manifestEntry);
      fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
    }
    await new Promise(r => setTimeout(r, 500));
  }

  // Download JEE Main
  for (let i = 0; i < data.jee.length; i++) {
    const item = data.jee[i];
    const parts = item.viewerUrl.split('/');
    const slug = parts[parts.length - 2] || `paper-${i + 1}`;
    const cleanSlug = slug.replace(/^jee-main-/, '').replace(/^jee-/, '').toUpperCase();
    const filename = `JEE-Main-${item.year}-Official-Paper-${cleanSlug}.pdf`;
    const targetDir = path.join(ARCHIVE_DIR, '01-national-ug-entrances', 'jee-main');

    const result = await downloadFile(item, targetDir, filename);
    if (result) {
      const manifestEntry = {
        id: `jee-main-${item.year}-${cleanSlug.toLowerCase()}`,
        exam_name: "JEE Main (Joint Entrance Examination)",
        category: "01-national-ug-entrances",
        sub_category: "jee-main",
        subject: `JEE Main ${cleanSlug} Question Paper`,
        year: item.year,
        file_name: filename,
        relative_path: path.relative(ROOT_DIR, result.targetPath).replace(/\\/g, '/'),
        file_size_kb: result.sizeKb,
        source: "NTA / Verified Repository",
        verified: true,
        downloaded_at: new Date().toISOString()
      };
      const idx = manifest.findIndex(m => m.relative_path === manifestEntry.relative_path);
      if (idx >= 0) manifest[idx] = manifestEntry;
      else manifest.push(manifestEntry);
      fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
    }
    await new Promise(r => setTimeout(r, 500));
  }

  console.log(`\n========================================`);
  console.log(`FINISHED NEET & JEE Main download! Total items in manifest: ${manifest.length}`);
  console.log(`========================================\n`);
}

run();
