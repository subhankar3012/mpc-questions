import fs from 'node:fs';
import path from 'node:path';

const MANIFEST_PATH = 'data/competitive-archive/manifest.json';
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

console.log(`Starting purge. Initial manifest count: ${manifest.length}`);

const kept = [];
let deletedCount = 0;

for (const item of manifest) {
  // Purge any file from Techofworld or ObjectiveIAS or third party blogs
  if (item.source.includes('Techofworld') || item.source.includes('ObjectiveIAS')) {
    const fullPath = path.resolve(item.relative_path);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      console.log(`[DELETED FILE] ${item.file_name}`);
    }
    deletedCount++;
  } else {
    kept.push(item);
  }
}

fs.writeFileSync(MANIFEST_PATH, JSON.stringify(kept, null, 2), 'utf8');
console.log(`\n========================================`);
console.log(`PURGE COMPLETE!`);
console.log(`Deleted: ${deletedCount} competitor/third-party files`);
console.log(`Remaining clean official papers: ${kept.length}`);
console.log(`========================================\n`);
