# Catarse 1.5 Alpha

**Catarse** is an open-source, browser-based graphics editor for quickly exploring visual ideas in 2D with 3D support. It is intended for sketches, visual concepts, composition studies and communicating ideas—not as a replacement for full-featured production software.

- **Live demo:** https://goamo.github.io/catarse-official/
- **Source code:** https://github.com/Goamo/Catarse
- **License:** GNU General Public License v3.0 (see [`LICENSE`](LICENSE))
- **Release:** `1.5.0-alpha.0` — an early, experimental release. Expect unfinished workflows and bugs.

> The repository's `main` branch and the downloadable 1.5 Alpha archive may be at different stages until the release is published. Use the tagged release archive when one is available.

## What is included

- 2D drawing brushes, including round, square, spray, watercolor and oil-style brushes.
- An eraser that can remove parts of existing strokes.
- Layers with visibility, deletion, renaming and ordering controls.
- 2D and 3D primitives, with selection and move, rotate and scale tools.
- Undo and redo for supported editing operations.
- A 3D workspace with drawing planes, camera controls and experimental Smart Anchor assistance.
- Project save/open in Catarse's JSON project format, plus browser autosave.
- PNG export with configurable output scale and image adjustments.
- Timeline and frame-related controls for ongoing animation experiments.
- Russian, English, Simplified Chinese and German interface translations.
- Pointer Events input for mouse, touch and compatible styluses. Pressure-sensitive input depends on browser and hardware support.
- A service-worker cache for offline use after the application has been loaded successfully once.

Some tools and device-specific interactions are still experimental. The alpha release has not completed visual QA on every phone, tablet, stylus or desktop/browser combination.

## Requirements

- A modern browser with WebGL support and JavaScript modules enabled.
- Node.js 18 or newer to use the included development server and test commands.
- No npm packages need to be installed; Three.js and anime.js runtime files are included in `vendor/`.

## Run locally

1. Download and extract the release archive.
2. Open a terminal in the folder containing `package.json`.
3. Start the local server:

   ```bash
   npm start
   ```

4. Open <http://localhost:8080> in your browser.

To choose another port:

```bash
PORT=8095 npm start
```

On Windows PowerShell:

```powershell
$env:PORT=8095
npm start
```

To test on a phone or tablet connected to the same Wi-Fi network, keep the server running and open `http://COMPUTER-LAN-IP:8080` on the device. Replace `COMPUTER-LAN-IP` with the computer's local network address. The operating system firewall may need to allow the selected port.

The included server binds to `0.0.0.0` by default so other devices on the local network can reach it. It is a simple development server; do not expose it directly to the public internet.

## Tests and checks

No dependency installation is required.

```bash
npm run check
npm test
```

- `npm run check` runs Node's syntax checker against the JavaScript modules in the application root.
- `npm test` runs the automated unit and regression tests using Node's built-in test runner.

Passing automated tests does not replace browser-based and real-device testing. In particular, verify drawing, selection, transforms, project save/open, export, orientation changes and panel behavior on the devices you intend to support.

## Project structure

| Path | Purpose |
|---|---|
| `index.html`, `styles.css` | Application shell and interface styling |
| `index.js` | Application entry point and module wiring |
| `coreCanvas.js`, `globals.js` | Three.js scene, cameras, renderer and shared state |
| `brushTools.js`, `strokes.js`, `strokeMath.js` | Drawing, stroke construction and stroke geometry |
| `primitives.js`, `transformTools.js`, `gizmos.js` | Primitive creation, selection and transforms |
| `geometryCore.js`, `geometryBindings.js`, `geometryOperations.js`, `geometryDataAdapter.js` | Geometry assets, instances, operations and serialization |
| `layers.js`, `objectPanel.js`, `scenePanel.js` | Layer, object and scene panels |
| `project.js`, `history.js`, `exportImage.js` | Project persistence, undo/redo and image export |
| `smartAnchor.js`, `drawingAnchor.js`, `drawingPlaneMath.js` | Drawing assistance and plane calculations |
| `timeline.js`, `framePreview.js` | Timeline and frame preview features |
| `locales/`, `i18n.js`, `locales.js` | Interface translations and localization |
| `vendor/` | Locally bundled third-party runtime libraries |
| `tests/` | Automated unit and regression tests |

## Known limitations of this alpha

- The interface is still being refined for narrow phone screens and touch-first use. Some panels and workflows may be awkward on specific devices.
- Stylus pressure and side-button behavior depend on the device, browser and operating-system input stack; not every combination has been validated.
- Some 3D camera and drawing-plane workflows remain more convenient with a keyboard and mouse than with touch alone.
- Smart Anchor and frame/timeline workflows are experimental and may change.
- The project format is evolving. Keep backup copies of important projects when testing alpha builds.
- Offline availability depends on the service worker having installed its cache successfully while online. Browser storage can be cleared by the user or browser.

Please include your browser, operating system, device type and steps to reproduce when reporting a problem. Screenshots or short screen recordings are useful, but avoid sharing private project content.

## Contributing and reporting issues

Bug reports and focused suggestions are welcome through [GitHub Issues](https://github.com/Goamo/Catarse/issues). For code changes, submit a pull request with a concise explanation and test results. Keep changes scoped, preserve existing project compatibility where possible, and do not claim device support without testing it.

## Third-party software

Catarse includes third-party libraries in `vendor/`. See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for their names and license information. Their original notices are retained alongside the bundled files where provided.

---

## Кратко о проекте

Catarse — браузерный графический редактор для быстрых набросков и визуальных концепций в 2D с поддержкой 3D. Проект находится в стадии **1.5 Alpha**: часть возможностей экспериментальна, а адаптация интерфейса и устройств ввода продолжает проверяться.

Для запуска нужны Node.js 18 или новее: распакуйте архив, выполните `npm start` в папке проекта и откройте <http://localhost:8080>. Установка npm-зависимостей не требуется. Проверки: `npm run check` и `npm test`.
