# Catarse 1.5 Beta

**Catarse** is an open-source, browser-based graphics editor for quickly exploring visual ideas in 2D with 3D support. It is intended for sketches, visual concepts, composition studies and communicating ideas—not as a replacement for full-featured production software.

- **Live demo:** https://goamo.github.io/catarse-official/
- **Source code:** https://github.com/Goamo/Catarse
- **License:** GNU General Public License v3.0 (see [`LICENSE`](LICENSE))
- **Beta build:** `1.5.0-alpha.35.15` — an experimental beta build for testing the evolving 2D/3D workspace and object-interaction workflows.

> Catarse 1.5 Beta is under active development. Features, interface details and device behavior may change between builds; keep backups of projects used for testing.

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

Catarse — браузерный графический редактор для быстрых набросков и визуальных концепций в 2D с поддержкой 3D. Проект находится в стадии **1.5 Beta**: часть возможностей экспериментальна, а адаптация интерфейса и устройств ввода продолжает проверяться.

Для запуска нужны Node.js 18 или новее: распакуйте архив, выполните `npm start` в папке проекта и откройте <http://localhost:8080>. Установка npm-зависимостей не требуется. Проверки: `npm run check` и `npm test`.

## Scene Outliner (Alpha.8)

Список объектов активного слоя с логическими группами, групповым выделением и трансформацией, переименованием, видимостью и блокировкой.


### Scene Outliner icon assets

The Scene Outliner uses the in-document SVG symbol set in `index.html`. Standalone editable SVG source files and a reusable sprite are also provided in `icons/outliner/`.

### Alpha.10 — Hybrid Layers
The Layers and Scene Outliner views are now combined into one expandable tree. Layers remain the main organizational units; each layer can reveal its groups and individual objects. Layer visibility and locking are available directly in the tree, and lock state is saved with the project.

## Catarse Intelligence (alpha.34)

Alpha.34 adds a local Intelligence Core and a compact assistant panel. It can summarize the current scene, search scene objects using the existing multilingual vocabulary, inspect selection context, prepare axis movement/uniform scaling for confirmation (recorded in Undo/Redo), produce informational action plans, and run the experimental Vision Core against the current canvas. The assistant is optional and can be disabled. It does not use a cloud language model. See [`RELEASE_NOTES_ALPHA34.md`](RELEASE_NOTES_ALPHA34.md) for implemented scope and limitations.

## Catarse Vision Core (alpha.32)

The bundled `vision/vision_core.wasm` is a CPU-only scalar WebAssembly inference runtime. The compact trained model is stored in `vision/vision_model.bin` and is loaded by `VisionCore.create()` by default. It currently recognizes six synthetic sketch classes: `line`, `circle`, `square`, `triangle`, `ellipse`, and `cross`.

To reproduce training on a development machine with Clang (or another C compiler via `CC`):

```bash
npm run train:vision
npm run build:vision
```

Training runs natively on the CPU and generates the bundled INT8 model. End users do not need a C compiler or training tools: the prebuilt WASM runtime and model are included. This prototype is not connected to the scene search UI yet. Its synthetic-data score is not a measure of recognition quality on human drawings; real sketch collection, augmentation, evaluation and a larger model design are still required before semantic object recognition (for example, a hand-drawn cap) can be claimed.


## Catarse 1.5.0-alpha.35.1 — Workspace refinement

- Added a dedicated **Cameras & lights** workspace tab; camera and lighting controls no longer appear inside the Scene/Outliner tab.
- The floating AI launcher is hidden whenever the shared Creative Workspace is open and returns when the workspace is closed.
- Closing the assistant view returns to Scene instead of leaving an empty Intelligence tab.
- Workspace tabs now use a five-mode layout; phone landscape uses a horizontally scrollable tab strip to preserve usable touch targets.
- Automated verification: 193 tests and JavaScript syntax check (56 files).


## Catarse 1.5.0-alpha.35.2 — Project Management Workspace

- Renamed the former Layers entry point to **Project Management**.
- The shared workspace now has dedicated tabs for Layers & Objects, Resources, Intelligence, Geometry, Properties, and Cameras & Lights.
- Existing scene hierarchy and search remain in Layers & Objects; the assistant reuses the same scene context and search integration.
- Resources is an explicitly marked foundation view: a standalone asset manager is not yet connected. Animation remains in the existing timeline and is not duplicated here.
- Updated Russian, English, German and Simplified Chinese labels.


## Catarse 1.5.0-alpha.35.3 — Project icon refinement

- Replaced the duplicated folder glyphs: **Project Management** now uses a compass/overview symbol, while the **Project** menu (create/open/save) uses an open-folder symbol.
- Kept the existing button positions, actions, tooltips, and responsive layout unchanged.
- Added regression coverage for both distinct SVG symbols and updated the offline cache version.
- Automated verification: 197 tests and JavaScript syntax check (56 files).


## Catarse 1.5.0-alpha.35.5 — Centered project search

- Removed the persistent AI toolbar button entirely; there is no floating AI launcher.
- Added a wide, centered project search / command field in the top toolbar.
- `Ctrl+K` (or `Cmd+K` on macOS) focuses the field. Submitting a query opens the Intelligence tab inside Project Management and sends the query to the existing assistant.
- AI functionality remains available in the shared workspace and is not deleted.
- On phone-sized screens the search field moves to its own toolbar row; the keyboard hint is hidden to preserve space.
- Automated verification: 197 tests and JavaScript syntax check (56 files).


## Catarse 1.5.0-alpha.35.7 — Subtle micro-interactions

- Added a soft focus lift and short icon nudge to the centered project search.
- Added a restrained fade/slide entrance for the integrated Intelligence response and its message bubbles.
- Added a compact entrance animation for the frame picker, tactile hover/press feedback for timeline controls, and a brief selected-frame emphasis.
- All added motion respects the operating system's `prefers-reduced-motion` setting.
- No drawing, geometry, project serialization, or animation playback logic was changed.
- Automated verification: 197 tests and JavaScript syntax check (56 files).


## Catarse 1.5.0-alpha.35.10 — Wii Classic Motion

A unified, more expressive motion language inspired by Nintendo Wii: longer easing for panels, tabs, menus, controls, assistant replies and timeline selection. Direct drawing and geometry manipulation remain immediate, and reduced-motion preferences are respected. See `RELEASE_NOTES_ALPHA35_8.md`.
