const DEFAULT_WASM_URL = new URL('./vision_core.wasm', import.meta.url);
const DEFAULT_MODEL_URL = new URL('./vision_model.bin', import.meta.url);
const MODEL_MAGIC = 0x43565431; // CVT1
export const VISION_CLASSES = Object.freeze(['line', 'circle', 'square', 'triangle', 'ellipse', 'cross']);

/** Lightweight JS bridge for the C/WASM Catarse Vision Core. */
export class VisionCore {
  static async create({ wasmUrl = DEFAULT_WASM_URL, modelUrl = DEFAULT_MODEL_URL } = {}) {
    const response = await fetch(wasmUrl);
    if (!response.ok) throw new Error(`Vision Core WASM load failed: ${response.status}`);
    const bytes = await response.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(bytes, {});
    const core = new VisionCore(instance);
    if (modelUrl) {
      const modelResponse = await fetch(modelUrl);
      if (!modelResponse.ok) throw new Error(`Vision model load failed: ${modelResponse.status}`);
      core.loadModel(await modelResponse.arrayBuffer());
    }
    return core;
  }

  constructor(instance) {
    this.exports = instance.exports;
    this.memory = this.exports.memory;
    if (!this.memory || this.exports.vision_model_version() !== 1) {
      throw new Error('Unsupported Catarse Vision Core module');
    }
    this.inputCount = this.exports.vision_input_count();
    this.hiddenCount = this.exports.vision_hidden_count();
    this.classCount = this.exports.vision_class_count();
    this.exports.vision_reset_model();
    this.modelLoaded = false;
  }

  get memoryBytes() { return this.exports.vision_memory_bytes(); }
  get modelBytes() { return this.exports.vision_model_bytes(); }

  setModel({ weights1, bias1, weights2, bias2 }) {
    const e = this.exports;
    const specs = [
      [weights1, e.vision_weights_1_ptr(), e.vision_hidden_count() * e.vision_input_count(), Int8Array],
      [bias1, e.vision_bias_1_ptr(), e.vision_hidden_count(), Int32Array],
      [weights2, e.vision_weights_2_ptr(), e.vision_class_count() * e.vision_hidden_count(), Int8Array],
      [bias2, e.vision_bias_2_ptr(), e.vision_class_count(), Int32Array],
    ];
    for (const [source, pointer, length, Type] of specs) {
      if (!source || source.length !== length) throw new RangeError(`Invalid model tensor length; expected ${length}`);
      new Type(this.memory.buffer, pointer, length).set(source);
    }
    this.modelLoaded = true;
  }

  loadModel(buffer) {
    const view = new DataView(buffer);
    if (view.byteLength < 16 || view.getUint32(0, true) !== MODEL_MAGIC) throw new Error('Invalid Catarse Vision model file');
    const version = view.getUint32(4, true);
    const inputCount = view.getUint32(8, true);
    const hiddenCount = view.getUint32(12, true);
    if (version !== 1 || inputCount !== this.inputCount || hiddenCount !== this.hiddenCount) {
      throw new Error('Vision model architecture does not match the runtime');
    }
    let offset = 16;
    const takeI8 = length => { const result = new Int8Array(buffer.slice(offset, offset + length)); offset += length; return result; };
    const takeI32 = length => {
      if (offset % 4) throw new Error('Invalid model tensor alignment');
      const result = new Int32Array(length);
      for (let i = 0; i < length; i++, offset += 4) result[i] = view.getInt32(offset, true);
      return result;
    };
    const weights1 = takeI8(hiddenCount * inputCount);
    const bias1 = takeI32(hiddenCount);
    const weights2 = takeI8(this.classCount * hiddenCount);
    const bias2 = takeI32(this.classCount);
    if (offset !== view.byteLength) throw new Error('Unexpected trailing data in Vision model');
    this.setModel({ weights1, bias1, weights2, bias2 });
    return this;
  }

  infer(grayscale16x16) {
    if (!grayscale16x16 || grayscale16x16.length !== this.inputCount) {
      throw new RangeError(`Expected ${this.inputCount} grayscale pixels (16x16)`);
    }
    const input = new Float32Array(this.memory.buffer, this.exports.vision_input_ptr(), this.inputCount);
    input.set(grayscale16x16);
    const status = this.exports.vision_infer();
    if (status !== 0) throw new Error(`Vision inference failed: ${status}`);
    const output = new Float32Array(this.memory.buffer, this.exports.vision_output_ptr(), this.classCount);
    return Array.from(output);
  }
}

export { DEFAULT_WASM_URL, DEFAULT_MODEL_URL };
