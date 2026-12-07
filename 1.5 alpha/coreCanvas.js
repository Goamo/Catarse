// coreCanvas.js
import * as THREE from './vendor/three/build/three.module.js';
import { OrbitControls } from './vendor/three/examples/jsm/controls/OrbitControls.js';

import { updateLineResolution } from './strokes.js';
import { updateGizmoScale } from './transformTools.js';
import { loadRig, syncStage } from './sceneRig.js';
import { updateRigMarkers } from './rigMarkers.js';
import { updateDrawingPlanePreview } from './grid.js';
import { renderSmartAnchorOverlay } from './smartAnchor.js';
import {
  cameraPositions,
  setScene,
  setContentRoot,
  setCamera,
  setControls,
  setRenderer,
  setDrawingPlane,
  scene,
  camera,
  controls,
  renderer,
  drawingPlane
} from './globals.js';

export function initCanvasScene() {
  const newScene = new THREE.Scene();
  newScene.background = new THREE.Color(0xffffff);
  // Всё, что рисует пользователь, живёт в отдельной группе — её можно чистить, не задевая свет и плоскость
  const root = new THREE.Group();
  root.name = 'contentRoot';
  newScene.add(root);
  setContentRoot(root);

  setScene(newScene);
  loadRig();
}

export function initCamera() {
  const newCamera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  newCamera.position.copy(
    new THREE.Vector3(
      cameraPositions["2D"].x,
      cameraPositions["2D"].y,
      cameraPositions["2D"].z
    )
  );
  setCamera(newCamera);
}

export function initRenderer() {
  const newRenderer = new THREE.WebGLRenderer({
    canvas: document.getElementById("unifiedCanvas"),
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true // ← ОБЯЗАТЕЛЬНО для сохранения изображения!
  });
  newRenderer.setSize(window.innerWidth, window.innerHeight);
  newRenderer.setPixelRatio(window.devicePixelRatio);
  newRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  
  setRenderer(newRenderer);
  syncStage();

  // Делаем доступным глобально
  window.renderer = newRenderer;

  return newRenderer;
}

export function initControls() {
  const newControls = new OrbitControls(camera, renderer.domElement);
  // В 3D-режиме используем тот же широкий диапазон, что и в жестах 2D-холста.
  newControls.minDistance = 0.0001;
  newControls.maxDistance = 10000;
  newControls.enabled = false;
  setControls(newControls);
}

// Размер окна, под который создана плоскость; от него считается масштаб при resize
const drawingPlaneBase = { w: 1, h: 1 };

export function createDrawingPlane() {
  drawingPlaneBase.w = window.innerWidth;
  drawingPlaneBase.h = window.innerHeight;
  const planeGeometry = new THREE.PlaneGeometry(
    window.innerWidth / 40,
    window.innerHeight / 40
  );
  const planeMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide, // Исправлено!
    transparent: true,
    depthWrite: false,
    // blending: THREE.AdditiveBlending, // если нужен эффект
  });
  const plane = new THREE.Mesh(planeGeometry, planeMaterial);
  plane.renderOrder = -1; // белая плоскость рисуется первой, под всем содержимым
  scene.add(plane);
  setDrawingPlane(plane);
  syncStage();
}

// Вешается на window.resize один раз (в index.js)
export function handleResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateLineResolution(window.innerWidth, window.innerHeight);
  // Плоскость рисования подгоняем под размер окна, иначе у края экрана рисование прекращается
  drawingPlane.scale.set(window.innerWidth / drawingPlaneBase.w, window.innerHeight / drawingPlaneBase.h, 1);
}

function updateAdaptiveCameraClipPlanes() {
  if (!camera || !controls) return;

  // Keep the near/far range proportional to the view distance. A fixed near=0.1
  // would cut the drawing plane off when zooming in close; a fixed far=1000
  // would unnecessarily reduce depth precision at extreme close-up levels.
  const distance = Math.max(camera.position.distanceTo(controls.target), 0.0001);
  const nextNear = Math.max(0.000001, distance * 0.01);
  const nextFar = Math.max(nextNear * 1000, distance * 100);
  const nearChanged = Math.abs(camera.near - nextNear) > Math.max(0.000001, nextNear * 0.01);
  const farChanged = Math.abs(camera.far - nextFar) > Math.max(0.0001, nextFar * 0.01);

  if (nearChanged || farChanged) {
    camera.near = nextNear;
    camera.far = nextFar;
    camera.updateProjectionMatrix();
  }
}

export function animate() {
  requestAnimationFrame(animate);
  controls.update();
  updateDrawingPlanePreview();
  updateAdaptiveCameraClipPlanes();
  updateGizmoScale();
  const cameraPosDiv = document.getElementById("cameraPositionDisplay");
  if (cameraPosDiv && !cameraPosDiv.hidden && camera) {
    const { x, y, z } = camera.position;
    cameraPosDiv.textContent = `Camera: x=${x.toFixed(2)} y=${y.toFixed(2)} z=${z.toFixed(2)}`;
  }
  renderer.render(scene, camera);
  renderSmartAnchorOverlay();
  updateRigMarkers();
}
