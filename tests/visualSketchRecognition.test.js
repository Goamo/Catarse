import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectFaceLikeSketches, analyseVisualSketches as analyse } from '../visualSketchRecognition.js';
const stroke = (x1,y1,x2,y2) => ({ userData:{isStroke:true,stroke:{points:[[x1,y1,0],[x2,y2,0]]}} });
test('detects a simple face-like arrangement from separate eye and mouth strokes', () => {
  const eyesAndMouth = [stroke(0.2,0.2,0.3,0.25), stroke(0.7,0.2,0.8,0.25), stroke(0.35,0.75,0.65,0.8)];
  const result = detectFaceLikeSketches(eyesAndMouth);
  assert.equal(result.length, 1);
  assert.equal(result[0].objects.length, 3);
});
test('does not classify two strokes as a face', () => {
  assert.equal(detectFaceLikeSketches([stroke(0,0,0.1,0.1), stroke(0.5,0.5,0.6,0.6)]).length, 0);
});
test('recognizes closed compact eye-like strokes and a broad curved mouth', () => {
  const loop = (cx, cy, rx, ry) => {
    const points = [];
    for (let i = 0; i <= 16; i++) {
      const a = i / 16 * Math.PI * 2;
      points.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, 0]);
    }
    return { userData: { isStroke: true, stroke: { points } } };
  };
  const mouth = { userData: { isStroke: true, stroke: { points: [[0.35,0.72,0],[0.42,0.78,0],[0.5,0.8,0],[0.58,0.78,0],[0.65,0.72,0]] } } };
  const result = analyse([loop(0.3,0.25,0.05,0.06), loop(0.7,0.25,0.05,0.06), mouth]);
  assert.equal(result.length, 1);
  assert.equal(result[0].objects.length, 3);
  assert.ok(result[0].confidence >= 0.35);
});

test('keeps two spatially separate faces as independent visual results', () => {
  const face = (offset) => [
    stroke(offset + 0.2, 0.2, offset + 0.3, 0.25),
    stroke(offset + 0.7, 0.2, offset + 0.8, 0.25),
    stroke(offset + 0.35, 0.75, offset + 0.65, 0.8)
  ];
  const results = analyse([...face(0), ...face(2)]);
  assert.equal(results.length, 2);
  assert.equal(results[0].objects.length, 3);
  assert.equal(results[1].objects.length, 3);
  assert.notDeepEqual(results[0].objects, results[1].objects);
});
