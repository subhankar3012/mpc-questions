import fs from 'node:fs';
import path from 'node:path';

const manifest = JSON.parse(fs.readFileSync('data/competitive-archive/manifest.json', 'utf8'));

console.log('=== OFFICIAL ARCHIVE STATUS REPORT ===');
console.log(`Total verified papers: ${manifest.length}`);

const sources = {};
const categories = {};
let totalBytes = 0;
let validPdfs = 0;
let watermarksFound = 0;

for (const item of manifest) {
  const fullPath = path.resolve(item.relative_path);
  if (!fs.existsSync(fullPath)) {
    console.error(`[MISSING] ${item.file_name}`);
    continue;
  }
  const stat = fs.statSync(fullPath);
  totalBytes += stat.size;

  const buf = fs.readFileSync(fullPath);
  if (buf.subarray(0, 4).toString('ascii') === '%PDF') {
    validPdfs++;
  }

  const text = buf.toString('latin1');
  if (/techofworld|testbook|adda247/i.test(text)) {
    console.error(`[WATERMARK VIOLATION] in ${item.file_name}`);
    watermarksFound++;
  }

  sources[item.source] = (sources[item.source] || 0) + 1;
  const catKey = `${item.category} / ${item.sub_category}`;
  categories[catKey] = (categories[catKey] || 0) + 1;
}

console.log(`Valid %PDF Headers: ${validPdfs} / ${manifest.length}`);
console.log(`Watermark Violations: ${watermarksFound}`);
console.log(`Total Size: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);

console.log('\n--- Sources Breakdown ---');
for (const [s, count] of Object.entries(sources)) {
  console.log(`  • ${s}: ${count} papers`);
}

console.log('\n--- Categories Breakdown ---');
for (const [c, count] of Object.entries(categories)) {
  console.log(`  • ${c.padEnd(45)}: ${count} papers`);
}
console.log('======================================\n');
