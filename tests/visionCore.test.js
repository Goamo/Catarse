import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { VisionCore } from '../vision/visionCore.js';

const wasmPath = new URL('../vision/vision_core.wasm', import.meta.url);

async function createCore() {
  const bytes = await readFile(wasmPath);
  const { instance } = await WebAssembly.instantiate(bytes, {});
  return new VisionCore(instance);
}

test('WASM core exposes the fixed compact model contract', async () => {
  const core = await createCore();
  assert.equal(core.inputCount, 256);
  assert.equal(core.classCount, 6);
  assert.ok(core.modelBytes < 7000);
  assert.ok(core.memoryBytes < 20000);
});

test('inference returns finite logits for a 16x16 input', async () => {
  const core = await createCore();
  const pixels = new Float32Array(256);
  pixels[120] = 1;
  const logits = core.infer(pixels);
  assert.equal(logits.length, 6);
  assert.ok(logits.every(Number.isFinite));
});

test('model tensor dimensions are validated', async () => {
  const core = await createCore();
  assert.throws(() => core.setModel({ weights1: [], bias1: [], weights2: [], bias2: [] }), /Invalid model tensor length/);
});

test('input dimensions are validated', async () => {
  const core = await createCore();
  assert.throws(() => core.infer(new Float32Array(12)), /Expected 256 grayscale pixels/);
});

test('INT8 model tensors are copied into WASM memory and affect logits', async () => {
  const core = await createCore();
  core.setModel({
    weights1: new Int8Array(24 * 256),
    bias1: new Int32Array(24),
    weights2: new Int8Array(6 * 24),
    bias2: Int32Array.from([127, 0, 0, 0, 0, 0]),
  });
  const logits = core.infer(new Float32Array(256));
  assert.ok(logits[0] > logits[1]);
});

test('trained bundled model loads and produces six class scores', async () => {
  const core = await createCore();
  const model = await readFile(new URL('../vision/vision_model.bin', import.meta.url));
  core.loadModel(model.buffer.slice(model.byteOffset, model.byteOffset + model.byteLength));
  assert.equal(core.modelLoaded, true);
  const logits = core.infer(new Float32Array(256));
  assert.equal(logits.length, 6);
  assert.ok(logits.every(Number.isFinite));
});
