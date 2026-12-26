// ui.js — справка, кнопки файла и экспорта, язык, подсказки, курсор ластика
import { ProjectCameraRequiredError, saveCanvasAsImage, saveFrameSequence, saveMp4 } from './exportImage.js';
import { FRAME_RATE, saveProjectFile, openProjectFile, newProject } from './project.js';
import { undo, redo, canUndo, canRedo } from './history.js';
import { addLayer } from './layers.js';
import { closeMenus } from './toolbar.js';
import { setFramePickerOpen } from './timeline.js';
import { applyTranslations, setLanguage, onLanguageChange, getLanguage, t } from './i18n.js';
import * as globals from './globals.js';
import { eraserRadiusPx, isErasing, stopDrawing } from './brushTools.js';
import { cancelTransformDrag } from './transformTools.js';
import { cancelRigDrag } from './rigMarkers.js';
import { leaveRigInteractionMode } from './scenePanel.js';

const $ = (id) => document.getElementById(id);

// Круг размером с ластик следует за курсором; для остальных кистей показываем обычный прицел
export function updateBrushCursor(event) {
  const cursor = $('brushCursor');
  const canvas = globals.renderer?.domElement;
  if (!cursor || !canvas) return;

  const eraser = event && isErasing(event);
  cursor.hidden = !eraser;
  canvas.style.cursor = eraser ? 'none' : 'crosshair';
  if (eraser) {
    const size = eraserRadiusPx() * 2;
    cursor.style.width = cursor.style.height = `${size}px`;
    cursor.style.transform = `translate(${event.clientX - size / 2}px, ${event.clientY - size / 2}px)`;
  }
}

function showHint() {
  try {
    if (localStorage.getItem('catarse.hintShown')) return;
    localStorage.setItem('catarse.hintShown', '1');
  } catch { /* без localStorage подсказка просто показывается каждый раз */ }
  const hint = $('hint');
  hint.hidden = false;
  setTimeout(() => { hint.hidden = true; }, 6000);
}

function updateLanguagePicker() {
  const picker = $('langSelect');
  if (picker) picker.value = getLanguage();
}

export function syncHistoryButtons() {
  $('undoButton').disabled = !canUndo();
  $('redoButton').disabled = !canRedo();
}

export function setLayerPanelOpen(open) {
  $('layerPanel').hidden = !open;
  $('layerPanelToggle').setAttribute('aria-expanded', String(open));
  if (open && !matchMedia('(min-width: 780px)').matches) setFramePickerOpen(false);
}

function setupWorkspace() {
  const toolbar = $('toolbar');
  const sizeObserver = new ResizeObserver(() => {
    const bottom = toolbar.getBoundingClientRect().bottom;
    document.documentElement.style.setProperty('--workspace-top', `${Math.ceil(bottom) + 10}px`);
  });
  sizeObserver.observe(toolbar);

  const desktop = matchMedia('(min-width: 900px) and (pointer: fine)');
  setLayerPanelOpen(desktop.matches);
  desktop.addEventListener('change', () => setLayerPanelOpen(desktop.matches));

  const layerPanel = $('layerPanel');
  const layerToggle = $('layerPanelToggle');
  const docked = matchMedia('(min-width: 780px)');
  docked.addEventListener('change', ({ matches }) => {
    if (!matches && !layerPanel.hidden) setFramePickerOpen(false);
  });
  const closeLayerPanel = () => {
    setLayerPanelOpen(false);
    layerToggle.focus();
  };
  layerToggle.addEventListener('click', () => setLayerPanelOpen(layerPanel.hidden));
  $('closeLayerPanel').addEventListener('click', closeLayerPanel);

  // Touch-first bottom sheet: keep the canvas dominant while allowing the
  // scene panel to expand when the user deliberately drags its handle.
  const sheetHandle = $('layerPanelHandle');
  if (sheetHandle) {
    let dragStartY = 0;
    let dragStartHeight = 0;
    let dragging = false;
    const mobileSheet = matchMedia('(max-width: 650px) and (pointer: coarse)');
    const setSheetHeight = (height, animate = true) => {
      if (!mobileSheet.matches) return;
      layerPanel.classList.toggle('sheet-dragging', !animate);
      layerPanel.style.setProperty('--sheet-height', `${Math.max(18, Math.min(76, height))}dvh`);
      if (animate) requestAnimationFrame(() => layerPanel.classList.remove('sheet-dragging'));
    };
    sheetHandle.addEventListener('pointerdown', (event) => {
      if (!mobileSheet.matches || event.target.closest('button')) return;
      dragging = true;
      dragStartY = event.clientY;
      dragStartHeight = layerPanel.getBoundingClientRect().height / innerHeight * 100;
      sheetHandle.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    sheetHandle.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const delta = (dragStartY - event.clientY) / innerHeight * 100;
      setSheetHeight(dragStartHeight + delta, false);
    });
    const finishSheetDrag = () => {
      if (!dragging) return;
      dragging = false;
      const current = layerPanel.getBoundingClientRect().height / innerHeight * 100;
      const snap = [20, 42, 70].reduce((best, value) =>
        Math.abs(value - current) < Math.abs(best - current) ? value : best, 20);
      setSheetHeight(snap, true);
    };
    sheetHandle.addEventListener('pointerup', finishSheetDrag);
    sheetHandle.addEventListener('pointercancel', finishSheetDrag);
    layerToggle.addEventListener('click', () => {
      if (mobileSheet.matches && layerPanel.hidden === false && !layerPanel.style.getPropertyValue('--sheet-height')) {
        setSheetHeight(42);
      }
    });
  }
  layerPanel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      if (leaveRigInteractionMode()) {
        $('rigInteractionMode').focus();
        return;
      }
      closeLayerPanel();
    }
  });
  $('transformPropertiesButton').addEventListener('click', () => {
    setLayerPanelOpen(true);
    document.dispatchEvent(new CustomEvent('catarse:workspace-open-geometry'));
    const heading = $('transformPropertiesTitle');
    heading.scrollIntoView({ block: 'nearest' });
    heading.focus({ preventScroll: true });
  });
}

export function setupUI() {
  applyTranslations();
  updateLanguagePicker();
  onLanguageChange(updateLanguagePicker);
  $('langSelect').addEventListener('change', event => setLanguage(event.target.value));

  setupWorkspace();
  syncHistoryButtons();
  $('addLayerButton').addEventListener('click', addLayer);
  $('undoButton').addEventListener('click', () => {
    cancelRigDrag();
    cancelTransformDrag();
    undo();
  });
  $('redoButton').addEventListener('click', () => {
    cancelRigDrag();
    cancelTransformDrag();
    redo();
  });

  // Файл
  for (const [id, action] of [
    ['newProjectButton', newProject],
    ['openProjectButton', () => $('openProjectInput').click()],
    ['saveProjectButton', saveProjectFile],
  ]) {
    $(id).addEventListener('click', () => {
      closeMenus(true);
      action();
    });
  }
  $('openProjectInput').addEventListener('change', (e) => {
    const [file] = e.target.files;
    if (file) openProjectFile(file);
    e.target.value = ''; // чтобы можно было открыть тот же файл ещё раз
  });
  const exportOptions = () => ({
    transparent: $('exportTransparent').checked,
    scale: Number($('exportScale').value),
  });
  const pngButton = $('exportSave');
  const zipButton = $('exportSequence');
  const mp4Button = $('exportMp4');
  const labelMp4 = () => { mp4Button.textContent = t('export.mp4', { fps: FRAME_RATE }); };
  labelMp4();
  onLanguageChange(labelMp4);
  const downloadLink = $('exportDownload');
  const deliverExport = (blob, name) => {
    downloadLink.href = URL.createObjectURL(blob);
    downloadLink.download = name;
    downloadLink.textContent = t('export.download', { name });
    downloadLink.hidden = false;
    if (!window.matchMedia('(pointer: coarse)').matches) downloadLink.click();
  };
  const runExport = async (format) => {
    const progress = $('exportProgress');
    if (!downloadLink.hidden) URL.revokeObjectURL(downloadLink.href);
    downloadLink.hidden = true;
    downloadLink.removeAttribute('href');
    pngButton.disabled = zipButton.disabled = mp4Button.disabled = true;
    progress.textContent = t('export.preparing');
    cancelRigDrag();
    stopDrawing();
    cancelTransformDrag();
    try {
      const reportFrame = (number, count) => { progress.textContent = t('export.progress', { number, count }); };
      if (format === 'zip') await saveFrameSequence(exportOptions(), reportFrame, deliverExport);
      else if (format === 'mp4') await saveMp4(exportOptions(), reportFrame, deliverExport);
      else await saveCanvasAsImage(exportOptions(), deliverExport);
      progress.textContent = '';
    } catch (error) {
      if (error instanceof ProjectCameraRequiredError) {
        progress.textContent = error.message;
      } else {
        console.error(error);
        const failure = { png: 'export.pngFailed', zip: 'export.failed', mp4: 'export.mp4Failed' };
        progress.textContent = error.message === t('export.mp4Unsupported') ? error.message : t(failure[format]);
      }
    } finally {
      pngButton.disabled = zipButton.disabled = mp4Button.disabled = false;
    }
  };
  pngButton.addEventListener('click', () => runExport('png'));
  zipButton.addEventListener('click', () => runExport('zip'));
  mp4Button.addEventListener('click', () => runExport('mp4'));

  // Справка
  const help = $('helpDialog');
  $('helpButton').addEventListener('click', () => {
    closeMenus(true);
    help.showModal();
  });
  $('helpClose').addEventListener('click', () => help.close());
  document.addEventListener('keydown', (event) => {
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (event.key === '?' || event.key === 'F1') {
      event.preventDefault();
      help.open ? help.close() : help.showModal();
    }
  });

  // Диагностика камеры только по адресу ?debug
  if (new URLSearchParams(location.search).has('debug')) $('cameraPositionDisplay').hidden = false;

  showHint();
}
