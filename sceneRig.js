// Камеры проекта и источники света существуют независимо от кадров.
import * as THREE from './vendor/three/build/three.module.js';
import * as globals from './globals.js';

const DEFAULT_CAMERA = {
  id: 'default-camera', kind: 'camera', name: '1',
  position: [0, 0, 1], rotation: [0, 0, 0], fov: 75,
};
const DEFAULT_LIGHT = {
  id: 'default-light', kind: 'light', name: '1',
  position: [5, 5, 5], rotation: [-35.26439, 45, 0],
  color: '#ffffff', intensity: 1, lightType: 'directional', cone: 30,
};
const DEFAULT_AMBIENT = 0.12;
let objects = [];
let ambient = DEFAULT_AMBIENT;
let activeCamera = null;
let lightRoot;
const lightViews = new Map();
let stageRoot;
let ambientLight;
let stageEnabled = false;
const STAGE_BACKGROUND = new THREE.Color(0x101218);
const PAPER_BACKGROUND = new THREE.Color(0xffffff);
const FLOOR_Y = -0.25;
const BACKDROP_Z = -0.3;
const PRESET_LIGHT_ID = 'stage-spotlight';

export function createDefaultRig() {
  return normalizeRig({ objects: [DEFAULT_CAMERA, DEFAULT_LIGHT], activeCamera: DEFAULT_CAMERA.id });
}

export function normalizeRig(data = { objects: [DEFAULT_LIGHT], activeCamera: null }) {
  if (!Array.isArray(data?.objects)) throw new Error('scene rig');
  const fill = data.ambient ?? DEFAULT_AMBIENT;
  if (!Number.isFinite(fill) || fill < 0 || fill > 1) throw new Error('ambient light');
  if (data.stageEnabled !== undefined && typeof data.stageEnabled !== 'boolean') throw new Error('spotlight stage');
  const ids = new Set();
  const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
  const entries = data.objects.map(entry => {
    if (!entry || typeof entry.id !== 'string' || !entry.id || ids.has(entry.id) ||
        !['camera', 'light'].includes(entry.kind) || typeof entry.name !== 'string' ||
        !vector(entry.position) || !vector(entry.rotation)) throw new Error('scene rig object');
    if (entry.kind === 'camera' && !(Number.isFinite(entry.fov) && entry.fov >= 10 && entry.fov <= 120)) {
      throw new Error('camera field of view');
    }
    if (entry.kind === 'light' && (!/^#[0-9a-f]{6}$/i.test(entry.color) ||
        !Number.isFinite(entry.intensity) || entry.intensity < 0 || entry.intensity > 10)) {
      throw new Error('light settings');
    }
    ids.add(entry.id);
    const normalized = { ...entry, position: [...entry.position], rotation: [...entry.rotation] };
    if (entry.kind === 'light') {
      normalized.lightType = entry.lightType ?? DEFAULT_LIGHT.lightType;
      normalized.cone = entry.cone ?? DEFAULT_LIGHT.cone;
      if (!['directional', 'spot'].includes(normalized.lightType) ||
          !Number.isFinite(normalized.cone) || normalized.cone < 5 || normalized.cone > 85) {
        throw new Error('light type or cone');
      }
    }
    return normalized;
  });
  const cameras = entries.filter(entry => entry.kind === 'camera');
  if (data.activeCamera != null && !cameras.some(entry => entry.id === data.activeCamera)) {
    throw new Error('active camera');
  }
  return {
    objects: entries,
    activeCamera: data.activeCamera ?? cameras[0]?.id ?? null,
    ambient: fill,
    stageEnabled: data.stageEnabled ?? false,
  };
}

export function getRig() {
  return { objects, activeCamera, ambient, stageEnabled };
}

export function loadRig(rig = createDefaultRig()) {
  objects = rig.objects;
  activeCamera = rig.activeCamera;
  ambient = rig.ambient;
  stageEnabled = rig.stageEnabled;
  syncLights();
}

function orientation(rotation) {
  return new THREE.Euler(...rotation.map(THREE.MathUtils.degToRad), 'YXZ');
}

function syncLights() {
  if (lightRoot?.parent !== globals.scene) {
    lightRoot = new THREE.Group();
    stageRoot = new THREE.Group();
    globals.scene.add(lightRoot, stageRoot);
  }
  for (const light of lightRoot.children) light.shadow?.map?.dispose();
  lightRoot.clear();
  lightViews.clear();
  for (const mesh of stageRoot.children) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  stageRoot.clear();
  if (stageEnabled) {
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(200, 200),
      new THREE.MeshPhongMaterial({ color: 0xbcbcc0, shininess: 4 }));
    surface.name = 'stageSurface';
    surface.receiveShadow = true;
    stageRoot.add(surface);
  }
  ambientLight = new THREE.AmbientLight(0xffffff, ambient);
  lightRoot.add(ambientLight);
  for (const entry of objects) {
    if (entry.kind !== 'light') continue;
    const light = entry.lightType === 'spot'
      ? new THREE.SpotLight(entry.color, entry.intensity, 0, THREE.MathUtils.degToRad(entry.cone), 0.2, 0)
      : new THREE.DirectionalLight(entry.color, entry.intensity);
    light.position.fromArray(entry.position);
    const direction = new THREE.Vector3(0, 0, -1).applyEuler(orientation(entry.rotation));
    light.target.position.copy(light.position).add(direction);
    let beam;
    if (stageEnabled && light.isSpotLight && entry.intensity > 0) {
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
      light.shadow.camera.near = 0.05;
      light.shadow.camera.far = 12;
      light.shadow.bias = -0.00025;
      light.shadow.normalBias = 0.012;
      beam = addBeam(light, direction);
    }
    lightRoot.add(light, light.target);
    lightViews.set(entry.id, { light, direction, beam });
  }
  syncStage();
}

function addBeam(light, direction) {
  const length = 3;
  const radius = Math.tan(light.angle) * length;
  const geometry = new THREE.ConeGeometry(radius, length, 40, 1, true);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tint: { value: light.color },
      strength: { value: Math.min(0.19, light.intensity * 0.07) },
    },
    vertexShader: `
      varying vec3 viewPosition;
      varying vec3 viewNormal;
      varying float alongBeam;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        viewPosition = view.xyz;
        viewNormal = normalize(normalMatrix * normal);
        alongBeam = uv.y;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      varying vec3 viewPosition;
      varying vec3 viewNormal;
      varying float alongBeam;
      void main() {
        float edge = abs(dot(normalize(viewNormal), normalize(-viewPosition)));
        float fade = smoothstep(0.0, 0.22, alongBeam) * (1.0 - 0.55 * alongBeam);
        gl_FragColor = vec4(tint, strength * fade * smoothstep(0.0, 0.45, edge));
      }`,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(geometry, material);
  beam.name = 'stageBeam';
  beam.userData = { origin: light.position.clone(), direction, length };
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().negate());
  stageRoot.add(beam);
  return beam;
}

export function syncStage() {
  if (!stageRoot) return;
  const in3D = globals.currentMode === '3D';
  const surface = stageRoot.getObjectByName('stageSurface');
  if (surface) {
    surface.rotation.x = in3D ? -Math.PI / 2 : 0;
    surface.position.set(0, in3D ? FLOOR_Y : 0, in3D ? 0 : BACKDROP_Z);
  }
  for (const { beam } of lightViews.values()) {
    if (beam) positionBeam(beam, in3D);
  }
  stageRoot.visible = stageEnabled;
  globals.scene.background = stageEnabled ? STAGE_BACKGROUND : PAPER_BACKGROUND;
  if (globals.drawingPlane) globals.drawingPlane.visible = !in3D && !stageEnabled;
  if (globals.renderer) globals.renderer.shadowMap.enabled = stageEnabled;
}

function positionBeam(beam, in3D) {
  const { origin, direction, length } = beam.userData;
  const offset = in3D ? FLOOR_Y - origin.y : BACKDROP_Z - origin.z;
  const component = in3D ? direction.y : direction.z;
  const distance = Math.abs(component) > 0.02 ? offset / component : Infinity;
  const extent = distance > 0 ? Math.min(length, distance) : length;
  beam.scale.setScalar(extent / length);
  beam.position.copy(origin).addScaledVector(direction, extent / 2);
}

export function setRigObjectPosition(id, position) {
  const entry = objects.find(object => object.id === id);
  if (!entry) return;
  entry.position = [...position];
  previewLightPosition(id, position);
}

export function setRigObjectRotation(id, rotation) {
  const entry = objects.find(object => object.id === id);
  if (!entry) return;
  entry.rotation = [...rotation];
  previewRigObjectRotation(id, rotation);
}

// Предпросмотр направления не меняет состав проекта и не пересоздаёт свет.
export function previewRigObjectRotation(id, rotation) {
  const view = lightViews.get(id);
  if (!view) return;
  const direction = new THREE.Vector3(0, 0, -1).applyEuler(orientation(rotation)).normalize();
  view.direction.copy(direction);
  view.light.target.position.copy(view.light.position).add(direction);
  if (view.beam) {
    view.beam.userData.direction.copy(direction);
    view.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().negate());
    positionBeam(view.beam, globals.currentMode === '3D');
  }
}

// Предпросмотр перемещения не меняет данные, которые уйдут в автосохранение.
export function previewLightPosition(id, position) {
  const view = lightViews.get(id);
  if (!view) return;

  const { light, direction, beam } = view;
  light.position.fromArray(position);
  light.target.position.copy(light.position).add(direction);
  if (beam) {
    beam.userData.origin.copy(light.position);
    positionBeam(beam, globals.currentMode === '3D');
  }
}

export function setStageEnabled(value) {
  stageEnabled = value;
  syncLights();
}

export function applySpotlightPreset() {
  stageEnabled = true;
  ambient = 0.035;
  // Убираем штатный свет, пока он совпадает с исходной настройкой.
  objects = objects.map(entry => entry.id === DEFAULT_LIGHT.id &&
    Object.keys(DEFAULT_LIGHT).every(key => JSON.stringify(entry[key]) === JSON.stringify(DEFAULT_LIGHT[key]))
    ? { ...entry, intensity: 0 }
    : entry);
  const settings = globals.currentMode === '2D' ? {
    position: [-0.35, 0.42, 0.75], rotation: [-25, -22, 0], cone: 23, intensity: 1.6,
  } : {
    position: [-0.45, 0.72, 0.55], rotation: [-55, -38, 0], cone: 22, intensity: 1.6,
  };
  if (objects.some(entry => entry.id === PRESET_LIGHT_ID && entry.kind === 'light')) {
    updateRigObject(PRESET_LIGHT_ID, { ...settings, lightType: 'spot', color: '#ffffff' });
    return PRESET_LIGHT_ID;
  }
  return addRigObject('light', {
    ...settings,
    ...(objects.some(entry => entry.id === PRESET_LIGHT_ID) ? {} : { id: PRESET_LIGHT_ID }),
  });
}

export function addRigObject(kind, lightSettings = {}) {
  const numbers = objects.filter(entry => entry.kind === kind).map(entry => Number(entry.name) || 0);
  const common = { id: THREE.MathUtils.generateUUID(), kind, name: String(Math.max(0, ...numbers) + 1) };
  let entry;
  if (kind === 'camera') {
    const { camera } = globals;
    const angles = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    entry = {
      ...common, position: camera.position.toArray(),
      rotation: [angles.x, angles.y, angles.z].map(THREE.MathUtils.radToDeg), fov: camera.fov,
    };
    activeCamera ??= entry.id;
  } else {
    entry = {
      ...DEFAULT_LIGHT, ...common, lightType: 'spot',
      position: [0, 0, 1.5], rotation: [0, 0, 0], ...lightSettings,
    };
  }
  objects.push(entry);
  syncLights();
  return entry.id;
}

export function updateRigObject(id, changes) {
  const entry = objects.find(object => object.id === id);
  Object.assign(entry, changes);
  if (entry.kind === 'light') syncLights();
}

export function setActiveCamera(id) {
  if (objects.some(entry => entry.kind === 'camera' && entry.id === id)) activeCamera = id;
}

export function setAmbientLight(value) {
  ambient = value;
  ambientLight.intensity = value;
}

export function deleteRigObject(id) {
  objects = objects.filter(entry => entry.id !== id);
  if (activeCamera === id) activeCamera = objects.find(entry => entry.kind === 'camera')?.id ?? null;
  syncLights();
}

export function projectCamera() {
  const entry = objects.find(object => object.id === activeCamera);
  if (!entry) return null;
  const { camera } = globals;
  // При зуме редактора его границы отсечения могут обрезать кадр камеры проекта.
  const result = new THREE.PerspectiveCamera(entry.fov, camera.aspect, Math.min(camera.near, 0.01), Math.max(camera.far, 1000));
  result.position.fromArray(entry.position);
  result.rotation.copy(orientation(entry.rotation));
  result.updateMatrixWorld();
  return result;
}
