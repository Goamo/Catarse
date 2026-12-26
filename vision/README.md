# Catarse Vision Core 0.1

A small C inference runtime compiled to portable scalar WebAssembly.

## Current contract

- Input: 256 grayscale values (`16 × 16`, float values clamped to `0..1`).
- Network shape: `256 → 12 → 6`.
- Weights: signed INT8; biases: INT32.
- Activation: ReLU in the hidden layer.
- Output: six logits (the caller can later apply softmax and class labels).
- WebAssembly memory: fixed at 128 KiB for this build.
- No heap allocation, external runtime, GPU, threads, or background processing.

## Build

Run `npm run build:vision` from the project root. Clang with a wasm32 target and `wasm-ld` must be available.

## JavaScript API

```js
import { VisionCore } from './vision/visionCore.js';

const vision = await VisionCore.create();
const logits = vision.infer(new Float32Array(256));
```

A trained model must be supplied with `vision.setModel({ weights1, bias1, weights2, bias2 })`.

**Important:** this prototype currently contains zero-initialized weights. It validates the runtime and memory contract only; it does not yet recognize objects. Training, model data, preprocessing from Catarse strokes, and user-facing search integration are future milestones.
