import { mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'vision');
await mkdir(outDir, { recursive: true });
const compiler = process.env.CLANG || 'clang';
const args = [
  '--target=wasm32', '-O3', '-flto', '-nostdlib', '-fno-builtin',
  '-Wl,--no-entry', '-Wl,--export-all', '-Wl,--export-memory',
  '-Wl,--initial-memory=131072', '-Wl,--max-memory=131072',
  '-Wl,--strip-all', path.join(outDir, 'vision_core.c'),
  '-o', path.join(outDir, 'vision_core.wasm'),
];
const result = spawnSync(compiler, args, { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
console.log('Built vision/vision_core.wasm (portable scalar WebAssembly, fixed 128 KiB memory).');
