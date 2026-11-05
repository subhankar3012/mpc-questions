import fs from 'node:fs';
import path from 'node:path';

const manifest = JSON.parse(fs.readFileSync('data/competitive-archive/manifest.json', 'utf8'));

console.log(`Inspecting remaining ${manifest.length} files...`);

for (const item of manifest) {
  const fullPath = path.resolve(item.relative_path);
  if (!fs.existsSync(fullPath)) {
    console.log(`Missing: ${item.file_name}`);
    continue;
  }
  const buf = fs.readFileSync(fullPath);
  const text = buf.toString('latin1');
  const flags = [];
  if (/selfstudys/i.test(text)) flags.push('selfstudys');
  if (/techofworld/i.test(text)) flags.push('techofworld');
  if (/testbook/i.test(text)) flags.push('testbook');
  if (/adda247/i.test(text)) flags.push('adda247');
  if (/allen/i.test(text)) flags.push('allen');
  if (/resonance/i.test(text)) flags.push('resonance');
  if (/objective\s*ias/i.test(text)) flags.push('objectiveias');

  if (flags.length > 0) {
    console.log(`[FLAGGED] ${item.file_name} contains: ${flags.join(', ')}`);
  }
}

console.log('Inspection complete.');
