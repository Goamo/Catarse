import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const assistant = await readFile(new URL('../assistantPanel.js', import.meta.url), 'utf8');
const transforms = await readFile(new URL('../transformTools.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');

test('Project Workspace exposes six shared work modes including resources and cameras', () => {
  for (const tab of ['scene', 'resources', 'intelligence', 'geometry', 'properties', 'cameras']) {
    assert.match(assistant, new RegExp(`data-workspace-tab="${tab}"`));
  }
});

test('assistant is mounted into the shared workspace instead of a second drawer', () => {
  assert.match(assistant, /panelBody\.append\(root\.querySelector\('#assistantDrawer'\)\)/);
  assert.match(styles, /#layerPanel \.assistant-drawer\s*\{/);
});

test('phone portrait and landscape have distinct responsive workspace layouts', () => {
  assert.match(styles, /max-width:\s*650px\) and \(orientation:\s*portrait\)/);
  assert.match(styles, /max-width:\s*900px\) and \(orientation:\s*landscape\)/);
});

test('camera and light controls are moved out of Scene into their own tab', () => {
  assert.ok(assistant.includes(`scene: [$('#layerList'), $('objectPanel')]`));
  assert.match(assistant, /cameras: \[\$\('scenePanel'\)\]/);
  assert.match(assistant, /tabCameras/);
  assert.match(assistant, /scenePanel'\)\.open = name === 'cameras'/);
});

test('centered project search replaces the persistent AI toolbar button', () => {
  assert.match(html, /id="projectSearchForm" class="project-search"/);
  assert.match(html, /id="projectSearchInput" type="search"/);
  assert.match(assistant, /projectSearchForm.*submit/s);
  assert.match(assistant, /projectSearch\?\.focus\(\)/);
  assert.doesNotMatch(assistant, /assistantLauncher|toolbar-ai-launcher/);
  assert.doesNotMatch(html, /id="assistantLauncher"/);
});

test('assistant Escape returns to Scene without leaving an empty Intelligence view', () => {
  assert.ok(assistant.includes(`event.key === 'Escape'`));
  assert.ok(assistant.includes(`querySelector('[data-workspace-tab=\"scene\"]')?.click()`));
});

test('AI remains inside the shared workspace and is not exposed as a toolbar button', () => {
  assert.doesNotMatch(styles, /#assistantLauncher|toolbar-ai-launcher/);
  assert.match(assistant, /data-workspace-tab="intelligence"/);
  assert.match(assistant, /projectSearchForm/);
  assert.match(styles, /\.project-search/);
  assert.match(html, /id="icon-sparkles"/);
});

test('project entry points use distinct folder and compass icons', () => {
  assert.match(html, /layerPanelToggle: 'icon-compass', projectButton: 'icon-folder-open'/);
  assert.match(html, /id="icon-compass"/);
  assert.match(html, /id="icon-folder-open"/);
});

test('service worker cache is versioned for alpha.35.15 blue universal object switch', () => {
  assert.match(sw, /catarse-v1\.5\.0-alpha\.35\.15-universal-object-switch/);
});

test('service worker registration query matches the alpha.35.15 cache version', async () => {
  const entry = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.match(entry, /sw\.js\?v=1\.5\.0-alpha\.35\.15/);
});

test('3D transform dock follows selected objects and is hidden when no transform mode is active', () => {
  assert.match(transforms, /panel\.classList\.toggle\('is-object-attached', in3D && hasSelection && mode !== null\)/);
  assert.match(transforms, /updateTransformPanelPosition\(\)/);
  assert.match(transforms, /--transform-dock-x/);
  assert.match(styles, /#transformPanel\.is-object-attached/);
});

test('Project Workspace is named consistently and keeps resources explicit', () => {
  assert.match(assistant, /workspaceTitle: 'Управление проектом'/);
  assert.match(assistant, /resourcesHint:/);
  assert.match(assistant, /resources: \[resources\]/);
});

test('universal object interaction switch is available in 2D and 3D with a top-bar popover', async () => {
  assert.match(html, /id="objectInteractionTrigger"/);
  assert.match(html, /id="objectInteractionCard"/);
  assert.match(html, /id="objectInteractionSwitch"/);
  assert.match(transforms, /interactionSwitch\.addEventListener\('click'/);
  assert.match(transforms, /if \(mode === null && !directSelection\) return false/);
  assert.match(transforms, /if \(mode === null && !directSelection\) return null/);
  assert.match(transforms, /if \(!directSelection\) exitAllModes\(\)/);
  assert.match(styles, /\.object-interaction-card/);
  const locales = await Promise.all(['ru', 'en', 'de', 'zh-CN'].map(locale => readFile(new URL(`../locales/${locale}.json`, import.meta.url), 'utf8')));
  for (const source of locales) {
    assert.match(source, /workspace\.objectInteraction/);
    assert.match(source, /workspace\.objectInteractionHint/);
    assert.match(source, /workspace\.objectInteractionOff/);
  }
});
