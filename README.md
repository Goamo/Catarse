# Catarse

**A 2D-oriented graphics editor with 3D capabilities.**

Catarse is an open-source graphics editor designed for quickly capturing ideas, plans, and visual concepts. It is intended for designers, artists, engineers, and other creative professionals who need to communicate their vision clearly — whether during client meetings, team discussions, workshops, or individual creative work.

The editor combines 2D drawing tools with a lightweight 3D environment, allowing users to create illustrations, explore spatial forms, and develop visual concepts within a single workspace.

Built with JavaScript, WebGL, and Three.js, Catarse is not intended to replace industry-standard professional software. Instead, it focuses on a different, yet equally important part of the creative process:

- Quickly sketching out ideas and concepts while they are still fresh.
- Creating 2D illustrations with additional 3D elements.
- Exploring spatial relationships, perspective, and compositions.
- Providing visual support during live discussions, meetings, and workshops.
- Combining drawings and geometric forms within a shared workspace.
- Experimenting with visual solutions in a lightweight environment.
- Saving the results of creative work and discussions as raster images (e.g., PNG).

Catarse aims to bring 2D drawing and 3D interaction closer together. Its 3D functionality serves as an extension of the drawing process rather than an attempt to become a conventional 3D modeling application.

# Core Features

The current development builds upon the original functionality of Catarse:

1. **2D Drawing** — a collection of brushes for drawing across different planes.
2. **3D Primitives** — adding and manipulating basic geometric objects.
3. **Object Transformation** — moving, rotating, scaling, and deleting objects.
4. **Layer Management** — organizing scene elements and controlling layer visibility.
5. **2D/3D Workflow** — combining drawings and spatial objects within the same workspace.
6. **Visual Export** — saving the current camera view as a PNG image.

Catarse is an evolving project. Its functionality, interface, and interaction model are being gradually expanded and refined.

# Current Development

Catarse is under active development.

The project has evolved beyond its initial release and continues to expand its architecture, creative capabilities, and supported workflows.

Current development milestones:

- **Version 1.0** — the initial stable release, introducing the core drawing, 3D object manipulation, and layer management functionality.
- **Version 1.5.0-alpha.4** — an experimental development build focused on expanding the editor's architecture, improving interaction, and introducing new creative tools.

Experimental builds may contain bugs, incomplete features, or unexpected behavior. They are primarily intended for testing and development rather than production use.

# Latest Updates & Development Direction

Recent development has focused on making Catarse a more flexible creative environment.

Current areas of development include:

- **Cross-Device Adaptation** — preparing the editor's tools and interface for desktop computers, laptops, tablets, and smartphones.
- **Touchscreen & Stylus Interaction** — developing more intuitive controls for touch gestures, stylus input, and precision-based drawing.
- **Scene Interaction** — improving object selection, transformation, and contextual controls.
- **Animation Tools** — exploring timeline-based workflows and frame-by-frame animation.
- **Smart Anchor** — developing a dynamic snapping system that can recognize existing lines and highlight nearby candidates, helping users connect new strokes to selected geometry.
- **Creative Workflow Integration** — exploring ways to combine drawing, spatial objects, and additional technical tools within one environment.

These areas represent ongoing development and future goals. Their availability depends on the current build.

# Online Version

You can try the currently deployed version of Catarse here:

**https://goamo.github.io/catarse-official/**

# Source Code & Repositories

Catarse is an open-source project. Its source code and published web version are maintained in separate repositories.

**Main Repository — source code and development:**

https://github.com/Goamo/Catarse

**Official Repository — published web version:**

https://github.com/Goamo/catarse-official

# Installation Guide

Catarse is a browser-based application. To run it locally, you need a modern web browser and a local development server.

## Requirements

- A modern web browser.
- Visual Studio Code (recommended).
- Live Server extension for Visual Studio Code.
- Node.js where required by the development workflow.

## Running Locally

1. **Download** or clone the repository containing the version you want to use.

2. **Unzip** the downloaded archive, if applicable.

3. **Install Visual Studio Code**:

   3.1) Open Visual Studio Code.

   3.2) Find the **Extensions** tab in the left panel.

   3.3) Search for **Live Server** and install it.

4. **Open** the project folder in Visual Studio Code.

5. Find the application's `index.html` file.

6. Right-click the file and select **Open with Live Server**.

7. **Done!**

   Catarse should now open in your default browser, allowing you to work with the application locally.

For development builds, follow the instructions and scripts provided in the corresponding version's project folder.

# Development Roadmap

Catarse is an evolving project, and its development is focused on gradually expanding the editor's creative capabilities, improving its usability, and bringing 2D and 3D workflows closer together.

**One of the main priorities of Catarse is to adapt its entire creative toolkit not only for desktop and laptop computers, but also for tablets and smartphones.**

Rather than simply adapting the existing desktop interface to smaller screens, the goal is to rethink and refine the interaction model for each type of device while maintaining a consistent creative environment.

This includes adapting tools and controls for touchscreens, stylus input, and traditional mouse and keyboard workflows.

The roadmap below outlines the planned development stages leading to **Catarse 2.0**, currently targeted for release in **2027**.

Please note that this roadmap is provisional. Features, priorities, and estimated release periods may change during development.

## Phase 1 — Foundation & Cross-Device Adaptation
**Version 1.5.x**

*Current development stage*

The main priority of this phase is to improve the existing editor architecture and adapt its tools and interaction model for different devices.

Planned areas of development:

- **Cross-Device Support** — adapting Catarse for desktop computers, laptops, tablets, and smartphones.
- **Touchscreen & Stylus Interaction** — developing intuitive controls for touch gestures, stylus input, and precision-based drawing.
- **Adaptive Interface** — reorganizing tools, panels, and controls to work comfortably across different screen sizes.
- **Unified Workflow** — maintaining a consistent set of creative capabilities across devices rather than creating completely separate versions of the application.
- **Scene Interaction** — improving object selection, contextual controls, and scene navigation.
- **Object Manipulation** — refining movement, rotation, and scaling workflows for both traditional and touch-based input.
- **Stability & Performance** — improving responsiveness and reliability across different hardware configurations.

The goal is to make Catarse a genuinely cross-device creative environment, where users can move between a desktop computer, tablet, or smartphone without losing access to the core workflow.

## Phase 2 — Advanced Drawing & Geometry
**Version 1.6.x**

The focus shifts towards making the relationship between 2D drawing and 3D geometry more direct.

Planned features:

- Drawing-based geometry creation.
- Converting selected strokes into basic 3D forms.
- Improved interaction between drawings and existing scene objects.
- More flexible spatial snapping and alignment tools.
- Further development of the Smart Anchor system.
- Improved control over drawing planes and spatial references.

## Phase 3 — Animation & Timeline
**Version 1.7.x**

This stage aims to introduce animation as another part of the creative workflow.

Planned features:

- Timeline-based animation workspace.
- Frame-by-frame drawing tools.
- Onion skin support for viewing neighboring animation frames.
- Basic keyframe and object animation workflows.
- Improved scene and animation organization.
- Integration of animation tools with existing drawing and 3D functionality.

## Phase 4 — Creative & Technical Tools
**Version 1.8.x**

This phase explores the integration of technical tools directly into the creative environment.

Planned areas of development:

- An environment for technical artists and creative scripting.
- Access to selected Catarse scene elements and properties through scripting.
- Experimental visual node-based workflows.
- More flexible object, geometry, material, and animation controls.
- Exploration of user-created tools and extensions.
- Improved integration between artistic workflows and procedural operations.

## Phase 5 — Workflow Integration & Refinement
**Version 1.9.x**

The purpose of this stage is to consolidate the previous development phases and prepare the application for its next major release.

Planned areas of development:

- Refinement of the overall interface and interaction model.
- Improved project organization and scene management.
- Further performance and stability improvements.
- Review of file formats and project compatibility.
- Improved import and export workflows.
- Cross-device usability and workflow consistency.
- Testing and preparation for the 2.0 release.

## Phase 6 — Catarse 2.0
**Target release: 2027**

Catarse 2.0 is intended to represent a major milestone in the project's development.

The goal is to bring together the main creative tools developed throughout the previous stages into a more unified environment.

The expected direction includes:

- A more complete 2D and 3D creative workflow.
- Improved drawing and geometry interaction.
- Integrated animation capabilities.
- A more flexible environment for technical and artistic workflows.
- Improved project management and compatibility.
- A refined interface designed for desktop computers, tablets, and smartphones.
- A more stable and extensible application architecture.

The exact feature set will depend on the progress and results of the preceding development stages.

# Beyond 2.0

Catarse is envisioned as a flexible creative environment that can grow beyond the boundaries of a conventional graphics editor.

Long-term research and development may explore:

- More advanced procedural tools and visual scripting.
- Expanded interoperability with other creative applications and project formats.
- Deeper integration of AI-assisted creative tools.
- Collaborative workflows for artists, designers, and engineers.
- A more extensible ecosystem of user-created tools and workflows.

These ideas are part of the project's long-term vision and are not currently tied to a specific release date.

# Feedback & Contributions

As Catarse continues to evolve, some bugs, incomplete features, or unexpected behavior may occur, especially in experimental builds.

If you encounter any issues or have suggestions for improvement, please report them through the GitHub repository.

Clear descriptions of problems and steps to reproduce them are especially helpful.

Thank you for your interest in Catarse!
