const fs = require('fs');
const content = fs.readFileSync('src/services/docContentData.ts', 'utf8');

const linkRegex = /href=["'](\/[^"']+)["']|path:\s*["'](\/[^"']+)["']/g;
const links = new Set();
let m;
while ((m = linkRegex.exec(content)) !== null) {
  links.add(m[1] || m[2]);
}

console.log('Found ' + links.size + ' unique internal links:');
const validPrefixes = [
  '/',
  '/docs',
  '/colleges',
  '/courses',
  '/questions',
  '/search',
  '/upload',
  '/donate',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/years',
  '/subjects',
  '/syllabus'
];

let allValid = true;
for (const link of links) {
  const isValid = validPrefixes.some(p => link === p || link.startsWith(p + '/'));
  if (isValid) {
    console.log('  [VALID] ' + link);
  } else {
    console.log('  [INVALID/UNRECOGNIZED] ' + link);
    allValid = false;
  }
}

if (allValid) {
  console.log('All internal links point to valid website paths!');
} else {
  console.error('Found invalid internal links!');
  process.exit(1);
}
