# Vision Core alpha.31 — test report

- C source compiled to WebAssembly with Clang: passed.
- WASM artifact size: approximately 3.1 KiB.
- Fixed linear memory: 128 KiB.
- Model tensor storage: below 5 KiB.
- Automated project tests: 177 passed, 0 failed.
- JavaScript syntax check: 48 root-level modules passed.
- WASM API tests: module contract, input validation, tensor validation/copying, and finite inference output passed.

## Not tested / not claimed

- No mobile browser or physical device performance measurement was performed.
- No object-recognition accuracy is claimed: model weights are zero-initialized and no training dataset exists yet.
- SIMD is not included in this first scalar baseline.
- The module is not yet connected to the Catarse search UI.
