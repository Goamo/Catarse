import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const brush = readFileSync(new URL('../brushTools.js', import.meta.url), 'utf8');
const grid = readFileSync(new URL('../grid.js', import.meta.url), 'utf8');
const controls = readFileSync(new URL('../controls.js', import.meta.url), 'utf8');

test('обычная кисть не ищет ближайшие штрихи и не наследует их глубину', () => {
  assert.doesNotMatch(brush, /findDrawingAnchor|\.automatic\b|rememberDrawingAnchor/);
});

test('настройки кисти используют явно выбранную плоскость, а не видимость сетки', () => {
  const start = grid.indexOf('export function getDrawingPlaneSettings()');
  const end = grid.indexOf('/**', start);
  assert.ok(start >= 0 && end > start);
  const settings = grid.slice(start, end);
  assert.match(settings, /resolveDrawingPlaneSettings\(drawingNormal, drawingOffsets, snapDrawing\)/);
  assert.doesNotMatch(settings, /gridVisibility/);
});

test('поиск линии доступен только через отдельный режим выбора глубины', () => {
  assert.match(grid, /export function handleDrawingDepthPick\(event\)/);
  assert.equal((grid.match(/findDrawingAnchor\(/g) ?? []).length, 1);
});


test('экранный режим выбран по умолчанию, а пробел включает отдельную глубину', () => {
  assert.match(grid, /let drawingNormal = 'view'/);
  assert.match(grid, /event\.code !== 'Space'/);
  assert.match(grid, /axis: 'viewDepth'/);
  assert.match(brush, /screenDeltaToDepth\(dx, dy, workPlane\.unitsPerPixel\)/);
});

test('XY сохраняет прежнюю автоматическую плоскость трансформаций', () => {
  assert.match(grid, /editingNormal = \['x', 'y'\]\.includes\(selected\) \? selected : null/);
});

test('экранная сетка отделена от вспомогательной сетки трансформаций', () => {
  assert.match(grid, /let screenGrid/);
  assert.match(grid, /screenGrid\.visible = useScreenGrid/);
  assert.match(grid, /new Matrix4\(\)\.makeBasis\(right, forward, gridZ\)/);
});


test('луч кисти использует актуальную матрицу камеры после поворота', () => {
  const update = brush.indexOf('globals.camera.updateMatrixWorld(true)');
  const ray = brush.indexOf('globals.raycaster.setFromCamera(globals.mouse, globals.camera)');
  assert.ok(update >= 0 && ray > update, 'матрица камеры должна обновляться до построения луча');
});

test('Smart Anchor предоставляет точную мировую точку кандидата для начала нового штриха', () => {
  assert.match(brush, /const hit = getIntersectionPoint\(event, workPlane\)/);
  assert.match(brush, /getSmartAnchorPoint/);
  assert.match(brush, /anchorPoint \? anchorPoint\.clone\(\)/);
  assert.match(controls, /if \(isSmartAnchorEnabled\(\)\) updateSmartAnchorPointer\(event\)/);
  assert.match(controls, /if \(isSmartAnchorEnabled\(\)\) updateSmartAnchorPointer\(event\)/);
});

test('Ctrl не включает привязку к сетке, пока Smart Anchor активен', () => {
  assert.match(brush, /event\.ctrlKey && !isSmartAnchorEnabled\(\)/);
});
