// primitives.js
import * as THREE from './vendor/three/build/three.module.js';
import { currentLayer, addToLayer } from './globals.js';
import { updateObjectList } from './objectPanel.js';
import { pushAction } from './history.js';
import { bindPrimitiveGeometry } from './geometryBindings.js';

function createGeometry(type) {
  switch (type) {
    case "cube": return new THREE.BoxGeometry(1,1,1);
    case "sphere": return new THREE.SphereGeometry(0.5,32,32);
    case "cylinder": return new THREE.CylinderGeometry(0.5,0.5,1,32);
    case "cone": return new THREE.ConeGeometry(0.5,1,32);
    case "torus": return new THREE.TorusGeometry(0.5,0.2,16,100);
    case "plane": return new THREE.PlaneGeometry(1,1);
    case "square": return shapeGeometry([-0.5,-0.5, 0.5,-0.5, 0.5,0.5, -0.5,0.5]);
    case "rectangle": return shapeGeometry([-1,-0.5, 1,-0.5, 1,0.5, -1,0.5]);
    case "triangle": return shapeGeometry([0,0.5, -0.5,-0.5, 0.5,-0.5]);
    case "equilateralTriangle": {
      const size = 1, h = Math.sqrt(3)/2 * size;
      return shapeGeometry([-size/2, -h/3,  size/2, -h/3,  0, 2*h/3]);
    }
    case "circle": return new THREE.CircleGeometry(0.5,64);
    case "ellipse":
      return new THREE.ShapeGeometry(new THREE.Shape().absellipse(0,0,0.7,0.4,0,Math.PI*2));
    case "star": return starGeometry();
    case "hexagon": return polygonGeometry(6, 0.5);
    case "semicircle": return semicircleGeometry();
    case "ring": return new THREE.RingGeometry(0.3,0.5,64);
    default: return null;
  }
}

/** Создаёт фигуру, не добавляя её в сцену (нужно и для вставки, и для загрузки проекта). */
// Плоские фигуры лежат в одной плоскости: без записи глубины они не «рябят» друг о друга,
// а порядок рисования определяется слоем и очередностью добавления
const FLAT_TYPES = new Set(['square', 'rectangle', 'triangle', 'equilateralTriangle', 'circle', 'ellipse',
  'star', 'hexagon', 'semicircle', 'ring', 'plane']);

// Новая фигура занимает примерно пятую часть высоты экрана
export const DEFAULT_SCALE = 0.35;

export function createPrimitiveMesh(type, color, geometryBinding = null) {
  const geometry = createGeometry(type);
  if (!geometry) {
    console.warn("Unknown primitive:", type);
    return null;
  }
  // transparent: true нужен, чтобы порядок слоёв работал и для фигур, и для штрихов (всё рисуется в одном проходе)
  const material = new THREE.MeshPhongMaterial({ color, side: THREE.DoubleSide, transparent: true, depthWrite: !FLAT_TYPES.has(type) });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.isPrimitive = true;
  mesh.userData.type = type;
  mesh.userData.color = color;
  bindPrimitiveGeometry(mesh, { type, color, binding: geometryBinding });
  return mesh;
}

export function insertPrimitive(type) {
  const layer = currentLayer();
  if (!layer || layer.locked || !layer.visible) return;
  const color = document.getElementById('primitiveColor')?.value ?? '#0077ff';

  const mesh = createPrimitiveMesh(type, color);
  if (!mesh) return;

  // Каждая следующая фигура появляется чуть в стороне, чтобы фигуры не сливались в одну в центре
  const n = layer.group.children.filter(o => o.userData.isPrimitive).length;
  mesh.scale.setScalar(DEFAULT_SCALE);
  mesh.position.set(((n % 5) - 2) * 0.2, (Math.floor(n / 5) % 3 - 1) * 0.2, 0);
  mesh.userData.layerId = layer.id;
  mesh.userData.sceneId = THREE.MathUtils.generateUUID();
  addToLayer(layer, mesh);

  pushAction({ type: 'change', layerId: layer.id, added: [mesh], removed: [] });
  updateObjectList();
  return mesh;
}

// Вспомогательные генераторы геометрии
function shapeGeometry(coords) {
  const shape = new THREE.Shape();
  shape.moveTo(coords[0], coords[1]);
  for (let i = 2; i < coords.length; i += 2) {
    shape.lineTo(coords[i], coords[i + 1]);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function polygonGeometry(sides, radius) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= sides; i++) {
    const ang = (i / sides) * Math.PI * 2;
    const x = Math.cos(ang) * radius;
    const y = Math.sin(ang) * radius;
    if (i === 0) shape.moveTo(x, y);
    else          shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function starGeometry() {
  const shape = new THREE.Shape();
  const outer = 0.5, inner = 0.2, spikes = 5;
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (i * Math.PI) / spikes;
    const r = (i % 2 === 0 ? outer : inner);
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) shape.moveTo(x, y);
    else         shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function semicircleGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.absarc(0, 0, 0.5, Math.PI, 0, false);
  shape.lineTo(-0.5, 0);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}
