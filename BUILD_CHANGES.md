# Build Execution & File Change Log

## Phase 0: Foundation - 2026-10-14 / Complete

### 🆕 Created Files

- `.prettierrc`: Defines the project's formatting rules.
- `src/app/router.tsx`: Central React Router route definition.
- `src/pages/Home.tsx`: Accessible home page rendered from the tool registry.
- `src/pages/ToolPage.tsx`: Typed tool route using `useParams` and lazy loading.
- `src/pages/NotFound.tsx`: Fallback route for unknown URLs.
- `BUILD_CHANGES.md`: Auditable record of phase implementation changes.

### ✏️ Modified Files

- `src/app/App.tsx`: Reduced the application shell to router composition and semantic navigation.
- `src/styles/globals.css`: Added design tokens, visible focus states, screen-reader utility styles, and accessible page styling.

### 🗑️ Deleted / Renamed Files

- None.

### 📑 Key Architectural Decisions & Exports

- Routing is centralized in `src/app/router.tsx`.
- Tool lookup remains registry-driven through `getToolById`.
- Tool components remain lazy-loaded through `React.Suspense`.
- Phase 0 deliberately excludes Phase 1 features such as search, toasts, file dropzones, and error boundaries.

### Validation

- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.

## Phase 2: Word to PDF Converter Engine - 2026-10-14 / Complete

### Created Files

- `src/utils/wordToPdf.ts`: Validates Word files, converts DOCX to HTML with Mammoth, renders HTML to a PDF blob with html2pdf.js, and exposes output naming helpers.
- `src/utils/wordToPdfHelpers.ts`: Keeps pure file validation and output naming helpers independent from browser-only PDF dependencies.
- `src/core/components/ErrorBoundary.tsx`: Catches tool render/runtime failures and presents a privacy-aware recovery message.
- `src/core/components/FileDropzone.tsx`: Accessible multi-file drag-and-drop and file-picker input.
- `src/core/components/ToolTemplate.tsx`: Shared document-tool heading and content wrapper.
- `src/core/hooks/useToast.ts`: Typed, auto-dismissing local notification state.
- `src/tools/word-to-pdf/index.ts`: Auto-discovered Word to PDF manifest.
- `src/tools/word-to-pdf/WordToPdfTool.tsx`: Batch queue UI, progress reporting, individual downloads, retry actions, and ZIP export.
- `tests/unit/wordToPdf.test.ts`: Unit coverage for extension validation and output naming.

### Modified Files

- `package.json`: Added `mammoth`, `html2pdf.js`, `jszip`, and the JSZip type package.
- `src/vite-env.d.ts`: Added the local type declaration required by html2pdf.js.
- `src/styles/globals.css`: Added converter controls, progress bars, queue, toast, error, and responsive styles.

### Key Architectural Decisions & Exports

- DOCX conversion is fully client-side: Mammoth produces HTML, then html2pdf.js produces a PDF blob.
- `.doc` files are accepted into the queue and receive a granular unsupported-format error because browser-safe Mammoth conversion requires DOCX.
- Queue processing is sequential to reduce browser memory pressure and preserve deterministic progress updates.
- A failed file does not stop other files; failed entries can be retried individually or in bulk.
- Outputs are retained in memory only until the page is closed or the queue is replaced.

### Validation

- `npm run lint` passed.
- `npm test` passed: 3 tests across 2 files.
- `npm run build` passed.
- Vite reports a large lazy tool chunk because html2pdf.js includes html2canvas and jsPDF; the converter remains code-split from the application shell.

## Phase 3: Image Editor Engine - 2026-10-14 / Complete

### Created Files

- `src/utils/imageEditor.ts`: Typed editor state, crop/filter models, transform helpers, canvas filter generation, and output naming.
- `src/tools/image-editor/index.ts`: Auto-discovered lazy image editor manifest.
- `src/tools/image-editor/ImageEditorTool.tsx`: Native Canvas 2D editor with upload, preview, crop/resize, rotation, flip, filters, quality, format export, and undo/redo.
- `tests/unit/imageEditor.test.ts`: Unit coverage for initial state, rotated dimensions, filter output, and filenames.

### Modified Files

- `src/core/components/FileDropzone.tsx`: Added reusable title and description props while preserving existing Word-to-PDF behavior.
- `src/styles/globals.css`: Added responsive editor toolbar, canvas stage, controls, range inputs, and export styling.

### Key Architectural Decisions & Exports

- The editor uses the native Canvas 2D API rather than a third-party canvas library, keeping the feature self-contained and avoiding another runtime dependency.
- Editor history stores immutable `ImageEditorState` snapshots with separate past, present, and future stacks.
- Crop and resize operate on the source-image coordinate system with editable X/Y bounds; output dimensions are recalculated after rotation.
- Preview zoom and pan are non-destructive view transforms and do not affect export dimensions.
- CSS filter values are applied through the canvas rendering context, so exported files match the preview.
- PNG, JPEG, and WebP are exported with the browser's `HTMLCanvasElement.toBlob` API. Quality controls apply to JPEG and WebP.
- Files remain local and object URLs are revoked after replacement or export.

### Validation

- `npm run lint` passed.
- `npm test` passed.
- `npm run build` passed.
