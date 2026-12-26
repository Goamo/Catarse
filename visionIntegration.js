import { VisionCore, VISION_CLASSES } from './vision/visionCore.js';
let corePromise = null;
export async function getVisionCore() {
  if (!corePromise) corePromise = VisionCore.create().catch(error => { corePromise = null; throw error; });
  return corePromise;
}

export function canvasToVisionInput(canvas) {
  if (!canvas) throw new TypeError('Холст не найден.');
  const tiny = document.createElement('canvas'); tiny.width = 16; tiny.height = 16;
  const context = tiny.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#fff'; context.fillRect(0, 0, 16, 16);
  context.drawImage(canvas, 0, 0, 16, 16);
  const pixels = context.getImageData(0, 0, 16, 16).data;
  const values = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const offset = i * 4;
    const gray = (pixels[offset] * 0.299 + pixels[offset + 1] * 0.587 + pixels[offset + 2] * 0.114) / 255;
    values[i] = 1 - gray;
  }
  return values;
}

export async function recognizeCanvasSketch(canvas) {
  const core = await getVisionCore();
  const logits = core.infer(canvasToVisionInput(canvas));
  const max = Math.max(...logits);
  const exp = logits.map(value => Math.exp(Math.max(-30, Math.min(30, value - max))));
  const sum = exp.reduce((a, b) => a + b, 0) || 1;
  const ranked = logits.map((score, index) => ({ label: VISION_CLASSES[index], confidence: exp[index] / sum, score }))
    .sort((a, b) => b.confidence - a.confidence);
  return { prediction: ranked[0], alternatives: ranked.slice(1, 3), model: 'Catarse Vision Core · 6 synthetic classes', warning: 'Оценка модели-прототипа, обученной на синтетических рисунках. Это не подтверждённая точность распознавания пользовательских эскизов.' };
}
