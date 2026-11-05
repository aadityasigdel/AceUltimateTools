---
version: 1
slug: 'src-tools-image-editor-imageeditortool-tsx'
primary_target: 'src/tools/image-editor/ImageEditorTool.tsx'
related_targets: ['src/utils/imageEditor.ts', 'src/styles/globals.css']
---

Scope: Single-image editor route and its shared styles. Mode: Operate. Audience: people making common edits to images in a browser without uploading originals. Success means choosing an edit tool, seeing the edit in the canvas, reversing or adjusting it, and exporting a validated result.

Constraints: Keep processing local; preserve the original source; use native browser APIs and existing dependencies; retain keyboard accessibility, reduced-motion behavior, current crop/resize/rotate/flip/filter controls, MIME and dimension validation, undo/redo, and resource cleanup. Do not claim Photoshop parity or implement unsupported cloud, AI, proprietary, or non-destructive mask features without verified behavior.

## Direction contract

THESIS: Make the editor a practical layered image workspace where the canvas remains central and familiar editing tools are grouped into purposeful, discoverable controls.

OWN-WORLD: Continue the established near-black blue-violet and restrained aurora palette through semantic theme tokens. Keep compact, high-contrast editor controls, thin borders, crisp typography, and precise spacing. The existing product direction lends palette, type, density, and subtle aurora; it does not replace familiar editor navigation or standard web controls.

STORY: Load one image locally, use common transforms and pixel-level annotation tools, manage editable overlay layers, tune image adjustments, then export a format-validated image. Clearly distinguish source image from editable overlay layers and explain when destructive pixel edits are applied.

FIRST VIEWPORT: Keep the top-level back link and product shell. In the workspace, show a compact, horizontally scrollable tool strip, a central checkerboard canvas with zoom/fit controls, and a contextual inspector with focused Transform, View, Layers, Draw, Adjust, and Export panels. Keep all panel navigation visible and settings vertically scrollable within the inspector so the canvas stays usable on short screens. On mobile, stack the canvas before the compact inspector and expose touch-sized tool buttons with accessible names.

FORM: Existing night-sky atlas direction adapted to the editor workbench; no new comp or asset is required for this code-led Operate feature expansion.

FINISH: Implement only complete, testable operations. Include failure, empty, selected, and disabled states; no fake or placeholder tools.

Unresolved: Complex selections, vector paths, masks, adjustment layers, healing/clone, and PSD import/export are out of scope unless implementation and testing can establish full local behavior.
