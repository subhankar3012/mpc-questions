import fs from 'node:fs';
import path from 'node:path';

const SRC_DIR = path.resolve('src');

function getAllFiles(dir, exts = ['.tsx', '.ts', '.jsx', '.js']) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(fullPath, exts));
    } else if (exts.some(ext => file.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

const files = getAllFiles(SRC_DIR);
console.log(`Scanning ${files.length} source files for hardcoded internal links...`);

const linkRegex = /(?:href|to)=["'](\/[a-zA-Z0-9_\-\/\?&=#]*)["']/g;
const linksFound = new Set();

for (const file of files) {
  const code = fs.readFileSync(file, 'utf-8');
  let match;
  while ((match = linkRegex.exec(code)) !== null) {
    const link = match[1];
    if (link && link.startsWith('/') && !link.startsWith('//')) {
      linksFound.add(link);
    }
  }
}

console.log(`Found ${linksFound.size} unique internal link patterns in source code.`);

// Known valid prefixes from App.tsx
const validRoots = [
  '/',
  '/questions',
  '/paper',
  '/question-papers',
  '/subjects',
  '/years',
  '/colleges',
  '/courses',
  '/syllabus',
  '/search',
  '/docs',
  '/upload',
  '/donate',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/reset-password',
  '/assets',
  '/ads.txt',
  '/favicon.ico',
  '/sitemap.xml',
  '/robots.txt'
];

let errors = 0;
for (const link of Array.from(linksFound).sort()) {
  const urlPath = link.split('?')[0].split('#')[0];
  const isValid = validRoots.some(root => urlPath === root || urlPath.startsWith(root + '/'));
  if (!isValid && !urlPath.includes('admin') && !urlPath.includes('secure-mpc-mgmt')) {
    console.error(`  [BROKEN/UNKNOWN ROUTE] ${link}`);
    errors++;
  } else {
    // console.log(`  [OK] ${link}`);
  }
}

if (errors === 0) {
  console.log('✓ All internal links in source code match valid route definitions!');
} else {
  console.error(`Found ${errors} broken/unknown internal links!`);
  process.exit(1);
}
