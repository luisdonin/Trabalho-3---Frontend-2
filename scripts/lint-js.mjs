import fs from 'node:fs';
import path from 'node:path';
import { transformSync } from 'esbuild';

function collectFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.jsx')) {
      results.push(full);
    }
  }
  return results;
}

const files = [
  path.resolve('vite.config.js'),
  ...collectFiles(path.resolve('src')),
];

let failed = false;
for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  const loader = file.endsWith('.jsx') ? 'jsx' : 'js';
  try {
    transformSync(code, { loader, sourcefile: file, format: 'esm' });
  } catch (err) {
    failed = true;
    console.error(`Lint syntax failure in ${file}:`, err.message || err);
  }
}

if (failed) {
  process.exit(1);
}
console.log(`Validated ${files.length} JavaScript files cleanly.`);
