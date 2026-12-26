import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('Hybrid Layers imports the layer-list updater used by refreshPanels', async () => {
  const source = await readFile(new URL('../objectPanel.js', import.meta.url), 'utf8');
  assert.match(source, /import\s*\{\s*updateLayerList\s*\}\s*from\s*['"]\.\/layers\.js['"]/);
  assert.match(source, /function\s+refreshPanels\s*\(\)\s*\{[\s\S]*?updateLayerList\(\)[\s\S]*?updateObjectList\(\)/);
});

test('Layer module avoids a static circular import of the Hybrid Layers panel', async () => {
  const source = await readFile(new URL('../layers.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /import\s*\{\s*updateObjectList\s*\}\s*from\s*['"]\.\/objectPanel\.js['"]/);
  assert.match(source, /import\(['"]\.\/objectPanel\.js['"]\)/);
});
