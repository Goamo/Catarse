import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const entries = await readdir(root, { withFileTypes: true });
const files = entries.filter(entry => entry.isFile() && entry.name.endsWith('.js')).map(entry => entry.name).sort();
let failed = false;

for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`\n[FAIL] ${file}\n${result.stderr}`);
  }
}

if (failed) process.exit(1);
console.log(`Syntax check passed: ${files.length} JavaScript files.`);
