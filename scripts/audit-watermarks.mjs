import fs from 'node:fs';
import path from 'node:path';

const manifest = JSON.parse(fs.readFileSync('data/competitive-archive/manifest.json', 'utf8'));

// Check for watermarks / text signatures in raw pdf text
for (const item of manifest) {
  const fullPath = path.resolve(item.relative_path);
  if (!fs.existsSync(fullPath)) continue;
  const content = fs.readFileSync(fullPath);
  
  // Quick scan for common watermark strings
  const str = content.toString('latin1');
  const hits = [];
  if (/techofworld/i.test(str)) hits.push('Techofworld');
  if (/objective\s*ias/i.test(str)) hits.push('ObjectiveIAS');
  if (/selfstudys/i.test(str)) hits.push('Selfstudys');
  if (/testbook/i.test(str)) hits.push('Testbook');
  if (/adda247/i.test(str)) hits.push('Adda247');

  if (hits.length > 0) {
    console.log(`[WATERMARK FOUND] ${item.file_name} -> Found: ${hits.join(', ')}`);
  }
}
