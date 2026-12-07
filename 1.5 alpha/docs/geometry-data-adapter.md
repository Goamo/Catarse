# Geometry Data Adapter

`geometryDataAdapter.js` is the explicit boundary between Three.js runtime geometry and
Catarse's engine-side geometry payload.

## Payload contract

- `format`: `catarse.buffer-geometry`
- `version`: `1`
- `attributes`: named, non-interleaved BufferAttributes (typed-array name, itemSize,
  normalized flag, usage and numeric values)
- `index`: vertex indices or `null`
- `groups`: material groups
- `drawRange`: start and count (`null` means unbounded / `Infinity` in Three.js)

The payload contains plain JSON-compatible data. It does not contain WebGL handles,
Three.js objects, materials, transforms, or scene ownership.

## Runtime flow

1. `bindPrimitiveGeometry()` captures a private clone of the primitive's original
   `BufferGeometry`.
2. `evaluatePrimitiveMeshGeometry()` serializes that source snapshot and passes it
   through the existing Geometry Stack Executor.
3. `applyPrimitiveMeshGeometry()` builds a new BufferGeometry only from a successful
   `mesh` result. Failed results leave the visible mesh unchanged.
4. `resetPrimitiveMeshGeometry()` restores a fresh clone of the original snapshot.

The source snapshot is intentionally separate from the currently displayed geometry.
This prevents a procedural stack from being applied repeatedly to its own previous
output when a user changes a parameter and evaluates again.

## Current limits

- Interleaved attributes are rejected rather than silently flattened.
- Morph targets, skinning data, custom draw callbacks, materials, and object transforms
  are outside this first adapter contract.
- The adapter does not implement a modifier algorithm. It only transfers geometry data
  safely between the runtime and the operation pipeline.
