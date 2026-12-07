// strokes.js — построение объектов Three.js для штриха.
// Штрих целиком — ОДИН объект (Group), а не сотни кусочков:
//   round   — Line2 (линия настоящей толщины в пикселях)
//   остальные кисти — InstancedMesh из «штампов» (квадраты/круги) вдоль траектории
import * as THREE from './vendor/three/build/three.module.js';
import { Line2 } from './vendor/three/examples/jsm/lines/Line2.js';
import { LineGeometry } from './vendor/three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from './vendor/three/examples/jsm/lines/LineMaterial.js';
import { brushSizePx } from './globals.js';
import { hash01, pressureScale, pressureOpacity } from './strokeMath.js';
import { getPenSettings } from './penSettings.js';

let nextStrokeId = 1;
export function newStrokeId() { return nextStrokeId++; }
export function reserveStrokeIds(maxUsed) { nextStrokeId = Math.max(nextStrokeId, maxUsed + 1); }

/** Размеры кисти в пикселях экрана и шаг между точками штриха. */
export function brushParams(brush, style) {
  const size = brushSizePx(style.thickness);
  switch (brush) {
    case 'square':     return { sizePx: size, stepPx: Math.max(1, size * 0.15) };
    case 'spray':      return { radiusPx: size, particlePx: Math.max(1.5, style.thickness * 0.4), stepPx: Math.max(2, size * 0.3), perPoint: style.sprayDensity ?? 30 };
    case 'watercolor': return { sizePx: size * 2, stepPx: Math.max(2, size * 0.2), stampOpacity: style.opacity * 0.12 };
    case 'oil':        return { sizePx: size, stepPx: Math.max(1, size * 0.12), stampOpacity: style.opacity };
    default:           return { widthPx: size, stepPx: 3 }; // round
  }
}

/** Шаг между точками штриха в единицах сцены. У линии с давлением шаг мельче: она рисуется «штампами». */
export function strokeStep(stroke) {
  const params = brushParams(stroke.brush, stroke.style);
  if (stroke.brush === 'round' && stroke.pressures) return Math.max(0.75, params.widthPx * 0.12) * stroke.upp;
  return params.stepPx * stroke.upp;
}

// === Общие ресурсы (не удаляются вместе со штрихом) ===
const sharedGeometries = {
  quad: Object.assign(new THREE.PlaneGeometry(1, 1), { userData: { shared: true } }),
  circle: Object.assign(new THREE.CircleGeometry(0.5, 24), { userData: { shared: true } }),
};

const materialCache = new Map();
let resolution = new THREE.Vector2(window.innerWidth, window.innerHeight);

function lineMaterial(style, widthPx, depthTest) {
  const key = `line|${style.color}|${widthPx}|${style.opacity}|${depthTest}`;
  if (!materialCache.has(key)) {
    const m = new LineMaterial({
      color: new THREE.Color(style.color).getHex(),
      linewidth: widthPx,
      transparent: true,
      opacity: style.opacity,
      depthWrite: false,
      depthTest,
    });
    m.resolution.copy(resolution);
    m.userData.shared = true;
    m.userData.isLine = true;
    materialCache.set(key, m);
  }
  return materialCache.get(key);
}

// perInstanceAlpha: у каждого штампа своя прозрачность (из атрибута instanceAlpha) — для давления пера
function stampMaterial(color, opacity, depthTest, perInstanceAlpha = false) {
  const key = `stamp|${color}|${opacity}|${depthTest}|${perInstanceAlpha}`;
  if (!materialCache.has(key)) {
    const m = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, depthTest,
    });
    if (perInstanceAlpha) {
      m.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('void main() {', 'attribute float instanceAlpha;\nvarying float vInstanceAlpha;\nvoid main() {\n  vInstanceAlpha = instanceAlpha;')
        shader.fragmentShader = shader.fragmentShader
          .replace('void main() {', 'varying float vInstanceAlpha;\nvoid main() {')
          .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= vInstanceAlpha;');
      };
      m.customProgramCacheKey = () => 'catarse-instance-alpha';
    }
    m.userData.shared = true;
    materialCache.set(key, m);
  }
  return materialCache.get(key);
}

/** Линиям нужен размер окна, чтобы толщина в пикселях не зависела от масштаба. */
export function updateLineResolution(width, height) {
  resolution.set(width, height);
  for (const m of materialCache.values()) {
    if (m.userData.isLine) m.resolution.copy(resolution);
  }
}

// === Построение ===
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();

export function createStrokeObject(stroke) {
  // Именно Object3D, а не Group: у Group renderOrder перебивал бы порядок слоя (см. applyRenderOrder в globals.js)
  const group = new THREE.Object3D();
  group.userData = { isStroke: true, stroke, layerId: stroke.layerId, filled: 0 };
  updateStrokeObject(group);
  return group;
}

/** Синхронизирует объект с stroke.points — вызывается после добавления точек. */
export function updateStrokeObject(group) {
  const { stroke } = group.userData;
  const params = brushParams(stroke.brush, stroke.style);
  const depthTest = stroke.mode !== '2D';

  // Обычная линия — Line2 одной толщины. Если у штриха есть давление пера, рисуем штампами разного размера
  if (stroke.brush === 'round' && !stroke.pressures) {
    updateRound(group, stroke, params, depthTest);
  } else {
    updateStamps(group, stroke, params, depthTest);
  }
  group.userData.filled = stroke.points.length;
}

function updateRound(group, stroke, params, depthTest) {
  const pts = stroke.points;
  if (pts.length >= 2) {
    group.userData.dot?.removeFromParent();
    group.userData.dot = null;

    const geometry = new LineGeometry();
    geometry.setPositions(pts.flat());
    let line = group.userData.line;
    if (!line) {
      line = new Line2(geometry, lineMaterial(stroke.style, params.widthPx, depthTest));
      line.frustumCulled = false;
      line.renderOrder = group.renderOrder;
      group.userData.line = line;
      group.add(line);
    } else {
      line.geometry.dispose();
      line.geometry = geometry;
    }
  } else if (pts.length === 1 && !group.userData.dot) {
    // Одиночный клик — точка
    const dot = new THREE.Mesh(sharedGeometries.circle, stampMaterial(stroke.style.color, stroke.style.opacity, depthTest));
    dot.position.set(...pts[0]);
    dot.quaternion.set(...stroke.facing);
    dot.scale.setScalar(params.widthPx * stroke.upp);
    dot.renderOrder = group.renderOrder;
    group.userData.dot = dot;
    group.add(dot);
  }
}

function updateStamps(group, stroke, params, depthTest) {
  const perPoint = stroke.brush === 'spray' ? params.perPoint : 1;
  const basePx = params.sizePx ?? params.widthPx;
  const need = stroke.points.length * perPoint;
  let mesh = group.userData.mesh;

  if (!mesh || need > mesh.userData.capacity) {
    const capacity = Math.max(need, (mesh?.userData.capacity ?? 128) * 2);
    let geometry = stroke.brush === 'square' ? sharedGeometries.quad : sharedGeometries.circle;
    const color = stroke.style.color;
    const opacity = params.stampOpacity ?? stroke.style.opacity;
    const pressured = !!stroke.pressures;
    if (pressured) {
      // Атрибут прозрачности свой у каждого штриха, поэтому геометрия не общая, а копия
      const base = geometry;
      geometry = base.clone();
      geometry.userData = {};
      const alpha = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
      if (mesh) alpha.array.set(mesh.geometry.getAttribute('instanceAlpha').array.subarray(0, mesh.count));
      geometry.setAttribute('instanceAlpha', alpha);
    }
    const next = new THREE.InstancedMesh(geometry, stampMaterial(color, opacity, depthTest, pressured), capacity);
    next.frustumCulled = false;
    next.renderOrder = group.renderOrder;
    next.userData.capacity = capacity;
    if (mesh) {
      next.instanceMatrix.array.set(mesh.instanceMatrix.array.subarray(0, mesh.count * 16));
      next.count = mesh.count;
      mesh.removeFromParent();
      mesh.dispose();
      if (!mesh.geometry.userData?.shared) mesh.geometry.dispose();
    } else {
      next.count = 0;
    }
    mesh = next;
    group.userData.mesh = mesh;
    group.add(mesh);
  }

  _q.set(...stroke.facing);
  _right.set(1, 0, 0).applyQuaternion(_q);
  _up.set(0, 1, 0).applyQuaternion(_q);

  const pressureCurve = getPenSettings().pressureCurve;
  const alphaAttr = stroke.pressures ? mesh.geometry.getAttribute('instanceAlpha') : null;
  let index = group.userData.filled * perPoint;
  for (let i = group.userData.filled; i < stroke.points.length; i++) {
    const [x, y, z] = stroke.points[i];
    const f = stroke.pressures ? pressureScale(stroke.pressures[i], pressureCurve) : 1;
    const alpha = stroke.pressures ? pressureOpacity(stroke.pressures[i]) : 1;
    if (stroke.brush === 'spray') {
      const scale = params.particlePx * stroke.upp;
      for (let k = 0; k < perPoint; k++) {
        const r = params.radiusPx * f * Math.sqrt(hash01(x, y, z, 2 * k)) * stroke.upp;
        const a = hash01(x, y, z, 2 * k + 1) * Math.PI * 2;
        _p.set(x, y, z)
          .addScaledVector(_right, Math.cos(a) * r)
          .addScaledVector(_up, Math.sin(a) * r);
        _s.setScalar(scale);
        if (alphaAttr) alphaAttr.array[index] = alpha;
        mesh.setMatrixAt(index++, _m.compose(_p, _q, _s));
      }
    } else {
      _p.set(x, y, z);
      _s.setScalar(basePx * f * stroke.upp);
      if (alphaAttr) alphaAttr.array[index] = alpha;
      mesh.setMatrixAt(index++, _m.compose(_p, _q, _s));
    }
  }
  mesh.count = index;
  mesh.instanceMatrix.needsUpdate = true;
  if (alphaAttr) alphaAttr.needsUpdate = true;
}
