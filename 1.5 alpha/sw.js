// sw.js — офлайн-режим. Сначала пробуем сеть (всегда свежая версия), если сети нет — берём из кеша.
// При добавлении нового файла программы допишите его в PRECACHE (это проверяет npm test).
const CACHE = 'catarse-v1.5.0-alpha.1-20261207';

const PRECACHE = [
  './',
  'index.html',
  'styles.css',
  'timeline.js',
  'zip.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'brushTools.js',
  'controls.js',
  'coreCanvas.js',
  'drawingAnchor.js',
  'drawingPlaneMath.js',
  'exportImage.js',
  'framePreview.js',
  'gestureMath.js',
  'gizmos.js',
  'globals.js',
  'geometryCore.js',
  'geometryBindings.js',
  'geometryOperations.js',
  'geometryDataAdapter.js',
  'geometryModifiers.js',
  'grid.js',
  'history.js',
  'i18n.js',
  'index.js',
  'tooltip.js',
  'layers.js',
  'locales.js',
  'locales/ru.json',
  'locales/en.json',
  'locales/zh-CN.json',
  'locales/de.json',
  'objectPanel.js',
  'primitives.js',
  'project.js',
  'penSettings.js',
  'placementMath.js',
  'placementFeedback.js',
  'penButtonDebug.js',
  'rigMarkers.js',
  'scenePanel.js',
  'sceneRig.js',
  'strokeMath.js',
  'smartAnchor.js',
  'strokeAnchorPlane.js',
  'strokes.js',
  'toolbar.js',
  'transformTools.js',
  'ui.js',
  'viewGestures.js',
  'vendor/anime.min.js',
  'vendor/three/build/three.module.js',
  'vendor/three/examples/jsm/controls/OrbitControls.js',
  'vendor/three/examples/jsm/lines/Line2.js',
  'vendor/three/examples/jsm/lines/LineGeometry.js',
  'vendor/three/examples/jsm/lines/LineMaterial.js',
  'vendor/three/examples/jsm/lines/LineSegments2.js',
  'vendor/three/examples/jsm/lines/LineSegmentsGeometry.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then(cached => cached || (request.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
