// smartAnchor.js — выбор мировой точки существующего штриха и привязка начала нового штриха.
import { Vector3, Vector4, Matrix4 } from './vendor/three/build/three.module.js';
import { camera, layers, renderer, currentMode } from './globals.js';

const MAX_CANDIDATES = 3;
const PICK_RADIUS = 18;
let enabled = false;
let pointer = null;
let candidates = [];
let selectedIndex = 0;
let overlay = null;
let status = null;

function ensureOverlay() {
  if (overlay || !renderer?.domElement?.parentElement) return;
  const canvas = document.createElement('canvas');
  canvas.id = 'smartAnchorOverlay';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: '2'
  });
  document.body.appendChild(canvas);
  overlay = canvas;
  status = document.createElement('div');
  status.id = 'smartAnchorStatus';
  status.setAttribute('role', 'status');
  Object.assign(status.style, {
    position: 'fixed', left: '50%', bottom: 'calc(env(safe-area-inset-bottom) + 22px)',
    transform: 'translateX(-50%)', zIndex: '970', pointerEvents: 'none',
    padding: '7px 12px', borderRadius: '9px', background: 'rgba(15,23,42,.88)',
    color: '#fff', font: '13px/1.35 system-ui,sans-serif', display: 'none',
    whiteSpace: 'nowrap', maxWidth: '90vw'
  });
  document.body.appendChild(status);
}
function setStatus(message) {
  ensureOverlay();
  if (!status) return;
  status.textContent = message || '';
  status.style.display = message ? 'block' : 'none';
}
function project(point, rect, matrix) {
  const v = new Vector4(point.x, point.y, point.z, 1).applyMatrix4(matrix);
  if (v.w <= 0 || v.z < -v.w || v.z > v.w) return null;
  const x = rect.left + rect.width * (1 + v.x / v.w) / 2;
  const y = rect.top + rect.height * (1 - v.y / v.w) / 2;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y, depth: v.w };
}
function closestOnSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const t = d2 ? Math.max(0, Math.min(1, ((p.x-a.x)*dx + (p.y-a.y)*dy) / d2)) : 0;
  const x = a.x + dx*t, y = a.y + dy*t;
  return { distance: Math.hypot(p.x-x,p.y-y), screenT: t, x, y };
}
export function findSmartAnchorCandidates(event, limit = MAX_CANDIDATES) {
  if (!camera || !renderer || !event) return [];
  camera.updateMatrixWorld(true);
  const rect = renderer.domElement.getBoundingClientRect();
  const projection = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const pointerPoint = { x: event.clientX, y: event.clientY };
  const found = [];
  for (const layer of layers) {
    if (!layer.group.visible) continue;
    for (const object of layer.group.children) {
      const points = object.userData.stroke?.points;
      if (!points?.length || !object.visible) continue;
      object.updateMatrixWorld(true);
      const world = points.map(raw => {
        const v = new Vector3().fromArray(raw);
        return object.localToWorld(v);
      });
      const screen = world.map(point => project(point, rect, projection));
      let best = null;
      if (world.length === 1 && screen[0]) {
        const d = Math.hypot(pointerPoint.x-screen[0].x, pointerPoint.y-screen[0].y);
        best = { distance:d, point:world[0].clone(), screenPoint:screen[0] };
      }
      for (let i=1;i<world.length;i++) {
        const a=screen[i-1], b=screen[i];
        if (!a || !b) continue;
        const hit=closestOnSegment(pointerPoint,a,b);
        if (!best || hit.distance < best.distance) {
          // Perspective-correct interpolation: screen fraction -> world fraction.
          const f=hit.screenT*a.depth / ((1-hit.screenT)*b.depth + hit.screenT*a.depth);
          best={ distance:hit.distance, point:world[i-1].clone().lerp(world[i],f),
            screenPoint:{x:hit.x,y:hit.y}, path:screen };
        }
      }
      if (best && best.distance <= PICK_RADIUS) {
        const viewPoint = best.point.clone().applyMatrix4(camera.matrixWorldInverse);
        found.push({ object, layerId:layer.id, distance:best.distance,
          depth: -viewPoint.z, point:best.point, screenPoint:best.screenPoint, path:screen });
      }
    }
  }
  // If strokes overlap on screen, prefer the one actually closer to the camera.
  found.sort((a,b)=>a.distance-b.distance || a.depth-b.depth);
  return found.slice(0,limit);
}
export function isSmartAnchorEnabled() { return enabled; }
export function getSmartAnchorPoint() { return candidates[selectedIndex]?.point?.clone() ?? null; }
export function getSmartAnchorState() { return { enabled, pending:false, anchored:!!candidates[selectedIndex], candidateCount:candidates.length, selectedIndex }; }
export function activateSmartAnchor() {
  if (currentMode !== '3D') { setStatus('Smart Anchor доступен в режиме 3D.'); return false; }
  enabled=true; candidates=[]; selectedIndex=0;
  pointer=null; setStatus('Ctrl удерживается: наведите перо на штрих для привязки');
  renderSmartAnchorOverlay();
  return true;
}
export function deactivateSmartAnchor() {
  enabled=false; candidates=[]; pointer=null;
  setStatus(''); renderSmartAnchorOverlay();
}
export function updateSmartAnchorPointer(event) {
  if (!enabled || currentMode !== '3D' || !event) return;
  pointer={clientX:event.clientX,clientY:event.clientY};
  const previous = candidates[selectedIndex]?.object;
  candidates=findSmartAnchorCandidates(pointer);
  const sameIndex = candidates.findIndex(candidate => candidate.object === previous);
  selectedIndex = sameIndex >= 0 ? sameIndex : 0;
  if (candidates.length) setStatus('Smart Anchor: кандидат найден');
  else setStatus('Удерживайте Ctrl и наведите перо на штрих');
  renderSmartAnchorOverlay();
}
export function selectSmartAnchorAtPointer(event) {
  // Совместимость со старыми вызовами: обновляем только hover-кандидат.
  // Возвращаем false, чтобы вызывающий код не трактовал метку как команду привязки.
  if (!enabled || currentMode !== '3D' || !event) return false;
  updateSmartAnchorPointer(event);
  return false;
}
export function cycleSmartAnchorCandidate() {
  if (!enabled || candidates.length < 2) return false;
  selectedIndex=(selectedIndex+1)%candidates.length;
  setStatus('Smart Anchor: выбран следующий ближайший штрих');
  renderSmartAnchorOverlay();
  return true;
}
// Совместимость со старыми вызовами: подтверждение и снятие больше не нужны.
export function confirmSmartAnchor() { return false; }
export function clearSmartAnchor() {
  if (!enabled) return false;
  candidates=[]; selectedIndex=0;
  setStatus('Удерживайте Ctrl и наведите перо на штрих');
  renderSmartAnchorOverlay();
  return true;
}
export function renderSmartAnchorOverlay() {
  if (!enabled) {
    if (overlay) {
      const ctx=overlay.getContext('2d'); ctx.clearRect(0,0,overlay.width,overlay.height);
    }
    return;
  }
  ensureOverlay();
  if (!overlay || !renderer) return;
  camera?.updateMatrixWorld(true);
  const rect=renderer.domElement.getBoundingClientRect();
  const projection=camera ? new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse) : null;
  for (const candidate of candidates) {
    const points=candidate.object?.userData?.stroke?.points || [];
    candidate.object?.updateMatrixWorld(true);
    candidate.path=points.map(raw => {
      const v=new Vector3().fromArray(raw);
      return project(candidate.object.localToWorld(v),rect,projection);
    });
    candidate.screenPoint=projection ? project(candidate.point,rect,projection) : candidate.screenPoint;
  }
  const dpr=window.devicePixelRatio||1;
  overlay.width=Math.round(window.innerWidth*dpr);
  overlay.height=Math.round(window.innerHeight*dpr);
  const ctx=overlay.getContext('2d');
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,window.innerWidth,window.innerHeight);
  const active=candidates[selectedIndex] || null;
  candidates.forEach((candidate,index)=>{
    const chosen=index===selectedIndex;
    const color=chosen?'#ffb020':['#36a3ff','#43c98b','#c084fc'][index%3];
    const p=candidate.screenPoint;
    if (p) {
      // Mark the candidate point only. Repainting the whole source stroke as a
      // colored path looked like an extra projection/guide line to the user.
      ctx.globalAlpha=chosen?1:.72;
      ctx.strokeStyle=color; ctx.lineWidth=chosen?3:2;
      ctx.fillStyle=chosen?'rgba(255,176,32,.20)':'rgba(54,163,255,.12)';
      ctx.beginPath(); ctx.arc(p.x,p.y,chosen?11:8,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle='#111827'; ctx.font='bold 11px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(String(index+1),p.x,p.y);
    }
  });
  ctx.globalAlpha=1;
  if (active?.point) {
    let p=active.screenPoint;
    if (!p && camera) {
      camera.updateMatrixWorld(true);
      const m=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      p=project(active.point,rect,m);
    }
    if (p) {
      ctx.strokeStyle='#ff9f0a'; ctx.lineWidth=3; ctx.fillStyle='rgba(255,159,10,.22)';
      ctx.beginPath(); ctx.arc(p.x,p.y,12,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x-18,p.y); ctx.lineTo(p.x+18,p.y); ctx.moveTo(p.x,p.y-18); ctx.lineTo(p.x,p.y+18); ctx.stroke();
    }
  }
}
