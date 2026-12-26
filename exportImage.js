// exportImage.js — экспорт рисунка в PNG и применение яркости/контраста
import * as globals from './globals.js';
import { t } from './i18n.js';
import { Color } from './vendor/three/build/three.module.js';
import { captureRenderedFrames, FRAME_RATE } from './project.js';
import { buildFrameGroup } from './framePreview.js';
import { disposeObjects } from './history.js';
import { createZip } from './zip.js';
import { projectCamera } from './sceneRig.js';

const MAX_SIDE = 8192; // больше большинство браузеров не нарисует
const MAX_PIXELS = 16 * 1024 * 1024;

export class ProjectCameraRequiredError extends Error {}

function requireExportCamera() {
  const view = projectCamera();
  if (!view) throw new ProjectCameraRequiredError(t('rig.cameraRequired'));
  return view;
}

// Яркость и контраст применяются ко всему изображению. Формулы те же, что у CSS-фильтров
// brightness()/contrast(), поэтому сохранённый файл выглядит как на экране.
export function getFilterFactors() {
  return {
    brightness: 1 + Number(globals.brightness) / 100,
    contrast: 1 + Number(globals.contrast) / 100,
  };
}

export function applyViewFilter() {
  const { brightness, contrast } = getFilterFactors();
  const canvas = globals.renderer?.domElement;
  if (canvas) canvas.style.filter = `brightness(${brightness}) contrast(${contrast})`;
}

function applyAdjustments(ctx, width, height) {
  const { brightness, contrast } = getFilterFactors();
  if (brightness === 1 && contrast === 1) return;
  const image = ctx.getImageData(0, 0, width, height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const v = (d[i + c] / 255) * brightness;
      d[i + c] = Math.max(0, Math.min(255, ((v - 0.5) * contrast + 0.5) * 255));
    }
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * Сохраняет рисунок в PNG.
 * @param {{transparent?: boolean, scale?: number}} options  прозрачный фон; во сколько раз увеличить размер
 */
function captureCanvas(
  { transparent = false, scale = 1, maxSide = MAX_SIDE } = {},
  frameGroup,
  exportCamera,
  out = document.createElement('canvas'),
) {
  const { renderer, scene, camera, drawingPlane } = globals;
  // Служебные объекты (гизмо, рамки выделения) в файл попадать не должны
  const hidden = [];
  scene.traverse(obj => {
    if (obj.userData.isHelper && obj.visible) hidden.push(obj);
  });
  const background = scene.background;
  const planeVisible = drawingPlane.visible;
  const pixelRatio = renderer.getPixelRatio();
  const clearColor = renderer.getClearColor(new Color());
  const clearAlpha = renderer.getClearAlpha();
  const contentVisible = globals.contentRoot.visible;

  const width = window.innerWidth * pixelRatio;
  const height = window.innerHeight * pixelRatio;
  const fit = Math.min(scale, maxSide / width, maxSide / height, Math.sqrt(MAX_PIXELS / (width * height)));
  const resize = fit !== 1;
  hidden.forEach(obj => { obj.visible = false; });
  if (frameGroup) {
    globals.contentRoot.visible = false;
    scene.add(frameGroup);
  }
  let ctx;
  try {
    if (transparent) {
      scene.background = null;
      drawingPlane.visible = false;
      renderer.setClearColor(0x000000, 0);
    }
    if (resize) renderer.setPixelRatio(pixelRatio * fit);
    renderer.render(scene, exportCamera);
    const source = renderer.domElement;
    if (out.width !== source.width) out.width = source.width;
    if (out.height !== source.height) out.height = source.height;
    ctx = out.getContext('2d');
    ctx.clearRect(0, 0, out.width, out.height);
    ctx.drawImage(source, 0, 0);
  } finally {
    if (frameGroup) scene.remove(frameGroup);
    globals.contentRoot.visible = contentVisible;
    if (resize) renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(clearColor, clearAlpha);
    scene.background = background;
    drawingPlane.visible = planeVisible;
    hidden.forEach(obj => { obj.visible = true; });
    renderer.render(scene, camera);
  }
  applyAdjustments(ctx, out.width, out.height);
  return out;
}

function encodePng(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error(t('export.failed'))), 'image/png');
  });
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function saveCanvasAsImage(options, deliver = download) {
  const view = requireExportCamera();
  if (!globals.renderer) throw new Error(t('export.notReady'));
  deliver(await encodePng(captureCanvas(options, undefined, view)), 'catarse.png');
}

export function previewScene() {
  const view = projectCamera();
  return view ? captureCanvas({ maxSide: 1200 }, undefined, view) : null;
}

export async function saveFrameSequence(options, onProgress, deliver = download) {
  const view = requireExportCamera();
  const frames = captureRenderedFrames();
  const entries = [];
  const canvas = document.createElement('canvas');
  const digits = Math.max(4, String(frames.length).length);
  try {
    for (const [index, frame] of frames.entries()) {
      onProgress(index + 1, frames.length);
      renderExportFrame(frame, options, view, canvas);
      const number = String(index + 1).padStart(digits, '0');
      entries.push({ name: `frame-${number}.png`, blob: await encodePng(canvas) });
    }
  } finally {
    canvas.width = canvas.height = 1;
  }
  deliver(await createZip(entries), 'catarse-frames.zip');
}

function renderExportFrame(frame, options, view, canvas) {
  const group = buildFrameGroup(frame);
  try {
    captureCanvas(options, group, view, canvas);
  } finally {
    disposeObjects([group]);
  }
}

const RECORDING_FPS = 30;

export async function saveMp4(options, onProgress, deliver = download) {
  const view = requireExportCamera();
  const mimeType = ['video/mp4;codecs=avc1', 'video/mp4;codecs=avc1.42001f']
    .find(type => globalThis.MediaRecorder?.isTypeSupported?.(type));
  if (!mimeType || !HTMLCanvasElement.prototype.captureStream) throw new Error(t('export.mp4Unsupported'));
  const frames = captureRenderedFrames();
  const source = document.createElement('canvas');
  const video = document.createElement('canvas');
  const videoOptions = { ...options, transparent: false, maxSide: 1920 };
  let stream;
  let recorder;
  let timer;
  try {
    renderExportFrame(frames[0], videoOptions, view, source);
    video.width = Math.max(2, source.width - source.width % 2);
    video.height = Math.max(2, source.height - source.height % 2);
    const ctx = video.getContext('2d', { alpha: false });
    const paint = () => ctx.drawImage(source, 0, 0, video.width, video.height);
    paint();
    stream = video.captureStream(RECORDING_FPS);
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
    const blob = await new Promise((resolve, reject) => {
      const chunks = [];
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onerror = ({ error }) => reject(error ?? new Error(t('export.mp4Failed')));
      recorder.onstop = () => {
        if (chunks.length) resolve(new Blob(chunks, { type: 'video/mp4' }));
        else reject(new Error(t('export.mp4Failed')));
      };
      recorder.onstart = () => {
        let index = 0;
        let ticks = 0;
        onProgress(1, frames.length);
        paint();
        timer = setInterval(() => {
          try {
            if (++ticks >= frames[index].duration * (RECORDING_FPS / FRAME_RATE)) {
              ticks = 0;
              if (++index === frames.length) {
                clearInterval(timer);
                recorder.stop();
                return;
              }
              renderExportFrame(frames[index], videoOptions, view, source);
              onProgress(index + 1, frames.length);
            }
            paint();
          } catch (error) {
            reject(error);
          }
        }, 1000 / RECORDING_FPS);
      };
      recorder.start();
    });
    deliver(blob, 'catarse.mp4');
  } finally {
    clearInterval(timer);
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    stream?.getTracks().forEach(track => track.stop());
    source.width = source.height = video.width = video.height = 1;
  }
}
