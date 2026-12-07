import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const precache = [...sw.matchAll(/^\s+'([^']+)',?$/gm)].map(m => m[1]).filter(p => p !== './');

test('офлайн-кеш: каждый файл из списка существует', () => {
  for (const path of precache) assert.ok(existsSync(new URL(path, root)), `нет файла: ${path}`);
});

test('офлайн-кеш: все модули программы (*.js в корне) есть в списке', () => {
  const modules = readdirSync(root).filter(f => f.endsWith('.js') && f !== 'sw.js');
  for (const file of modules) assert.ok(precache.includes(file), `${file} не добавлен в PRECACHE в sw.js`);
});

test('манифест: иконки существуют, указанные размеры верны', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  for (const icon of manifest.icons) {
    const png = readFileSync(new URL(icon.src, root));
    const [w, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.equal(`${w}x${h}`, icon.sizes, `размер ${icon.src}`);
  }
});
