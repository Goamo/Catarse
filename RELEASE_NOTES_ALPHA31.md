# Catarse 1.5.0-alpha.31 — Vision Core prototype

## Purpose
First engineering prototype for a single cross-platform computer-vision runtime in Catarse. This is a runtime/architecture milestone, not yet a trained object recognizer.

## Added
- `vision/vision_core.c`: dependency-free C inference kernel.
- `vision/vision_core.wasm`: portable scalar WebAssembly build.
- `vision/visionCore.js`: small JavaScript bridge for loading the WASM module, setting model tensors, and running inference.
- Fixed 16x16 grayscale input and compact INT8 MLP contract: 256 → 12 → 6.
- Fixed 128 KiB WebAssembly memory; no heap allocation, GPU dependency, worker, background loop, or network model download.
- `npm run build:vision` rebuilds the WASM module using Clang.
- Node tests validate module contract, inference output, and input/model dimensions.

## Important limitations
- The model weights are currently reset to zero. This deliberately tests the inference engine and cross-platform module contract; it does NOT recognize objects yet.
- There is no training pipeline or labeled dataset in this milestone.
- The current build is scalar WebAssembly. SIMD is deferred until baseline performance is measured and an optional SIMD build can be tested safely.
- The module is not yet connected to the user-facing search panel. It is an isolated prototype to avoid affecting the editor before the runtime is validated.

## Build

```bash
npm run build:vision
npm test
npm run check
```
