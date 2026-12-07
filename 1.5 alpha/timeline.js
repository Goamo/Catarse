import {
  addFrame, deleteFrame, duplicateFrame, FRAME_RATE, getPoseFrames, getTimeline, insertFrame,
  MAX_FRAME_DURATION, moveFrame, saveScenePose, selectFrame, setFrameDuration,
} from './project.js';
import { getLanguage, onLanguageChange, t } from './i18n.js';
import { refreshOnionSkin } from './framePreview.js';
import { selectedSceneObject } from './transformTools.js';
import { setLayerPanelOpen } from './ui.js';

let frameList;

export function openFramePicker() {
  setFramePickerOpen(true);
}

export function setFramePickerOpen(open) {
  if (open && !matchMedia('(min-width: 780px)').matches) setLayerPanelOpen(false);
  document.getElementById('framePicker').hidden = !open;
  document.getElementById('framePickerButton').setAttribute('aria-expanded', String(open));
  if (open) frameList?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

export function updatePoseButton() {
  const button = document.getElementById('savePoseButton');
  if (!button) return;
  const object = selectedSceneObject();
  const { activeFrame } = getTimeline();
  button.hidden = !object;
  button.textContent = object?.userData.poseTrack?.keys.some(key => key.frame === activeFrame) ? '◆' : '◇';
}

export function updatePoseMarkers() {
  if (!frameList) return;
  const marked = getPoseFrames();
  Array.from(frameList.children).forEach((button, index) => {
    button.textContent = marked.has(index) ? `${index + 1} ◆` : index + 1;
    button.setAttribute('aria-label', t(marked.has(index) ? 'timeline.poseFrame' : 'timeline.frame', { number: index + 1 }));
  });
}

export function setupTimeline() {
  frameList = document.getElementById('frameList');
  for (const id of ['onionSkin', 'onionCount', 'onionOpacity']) {
    document.getElementById(id).addEventListener('change', refreshOnionSkin);
  }
  document.getElementById('addFrameButton').addEventListener('click', addFrame);
  document.getElementById('insertFrameButton').addEventListener('click', () => insertFrame());
  document.getElementById('duplicateFrameButton').addEventListener('click', duplicateFrame);
  document.getElementById('deleteFrameButton').addEventListener('click', () => {
    const { activeFrame } = getTimeline();
    if (confirm(t('timeline.confirmDelete', { number: activeFrame + 1 }))) deleteFrame();
  });
  document.getElementById('moveFrameLeft').addEventListener('click', () => moveFrame(-1));
  document.getElementById('moveFrameRight').addEventListener('click', () => moveFrame(1));
  const durationInput = document.getElementById('frameDuration');
  durationInput.max = MAX_FRAME_DURATION;
  durationInput.addEventListener('change', () => {
    if (durationInput.validity.valid) setFrameDuration(durationInput.valueAsNumber);
    else durationInput.value = getTimeline().duration;
  });
  document.getElementById('savePoseButton').addEventListener('click', () => saveScenePose(selectedSceneObject()));
  document.getElementById('framePickerButton').addEventListener('click', () => {
    setFramePickerOpen(document.getElementById('framePicker').hidden);
  });
  onLanguageChange(renderTimeline);
  renderTimeline();
  document.getElementById('framePickerButton').disabled = false;
}

export function renderTimeline() {
  if (!frameList) return;
  const { count, activeFrame, duration, start } = getTimeline();
  document.getElementById('deleteFrameButton').disabled = count === 1;
  document.getElementById('moveFrameLeft').disabled = activeFrame === 0;
  document.getElementById('moveFrameRight').disabled = activeFrame === count - 1;
  document.getElementById('frameDuration').value = duration;
  const seconds = new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 2 });
  document.getElementById('frameTime').textContent = t('timeline.time', {
    start: seconds.format(start / FRAME_RATE), end: seconds.format((start + duration) / FRAME_RATE), fps: FRAME_RATE,
  });
  refreshOnionSkin();
  document.getElementById('onionHint').hidden = count > 1;
  document.getElementById('exportSequence').hidden = count < 2;
  document.getElementById('exportMp4').hidden = count < 2;
  document.getElementById('framePickerButton').textContent = t('timeline.current', { number: activeFrame + 1, count });
  frameList.replaceChildren();
  for (let index = 0; index < count; index++) {
    const button = document.createElement('button');
    button.type = 'button';
    if (index === activeFrame) button.setAttribute('aria-current', 'true');
    button.addEventListener('click', () => {
      selectFrame(index);
      frameList.querySelector('[aria-current]')?.focus({ preventScroll: true });
    });
    frameList.append(button);
  }
  updatePoseMarkers();
  updatePoseButton();
  frameList.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
