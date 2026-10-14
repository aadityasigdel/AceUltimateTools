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

## Phase 4: Product Polish - 2026-10-14 / Complete

### Created Files

- `public/manifest.webmanifest`: Installable web app metadata and theme colors.
- `public/icon.svg`: Dependency-free app icon used by the manifest.
- `public/sw.js`: Cache-first service worker for the app shell and runtime GET requests, with offline navigation fallback.
- `src/utils/history.ts`: Typed localStorage history for tool usage and non-PII operation metadata.
- `src/hooks/useKeyboardShortcuts.ts`: Central shortcut definitions and Ctrl/Cmd+K registration.
- `src/components/common/ShortcutModal.tsx`: Focused, dismissible keyboard-shortcut dialog.
- `tests/unit/history.test.ts`: localStorage history coverage.
- `tests/unit/fileDropzone.test.ts`: pure extension validation coverage.
- `tests/e2e/app.spec.ts`: home navigation, image-editor route, and shortcut modal smoke coverage.

### Modified Files

- `index.html`: Added manifest and theme-color metadata.
- `src/main.tsx`: Registers the service worker in production.
- `src/app/App.tsx`: Added shortcut access, modal state, and route-based local history tracking.
- `src/core/components/FileDropzone.tsx`: Added reusable extension validation and filters dropped/selected files.
- `src/styles/globals.css`: Added responsive header, modal, keyboard, and focus-oriented styles.
- `playwright.config.ts`: Allows local E2E runs to reuse an existing Vite server.

### Key Architectural Decisions & Exports

- The service worker uses a versioned cache and stale-cache cleanup without introducing a PWA plugin dependency.
- Local history stores tool IDs, labels, timestamps, and small metadata only; raw files and file contents are never persisted.
- Ctrl/Cmd+K and Shift+? open the shortcut dialog; Escape closes it. Text fields are not intercepted by the help shortcut.
- E2E tests target the production user flows while unit tests cover deterministic browser-independent utilities.

### Validation

- `npm run lint` passed.
- `npm test` passed: 9 tests across 5 files.
- `npm run build` passed.
- `npm run test:e2e` passed: 2 Chromium smoke tests.
- Docker image build was not run because Docker is not installed in the current environment; the Dockerfile uses standard Node and Nginx Alpine images and is documented in `DEPLOYMENT.md`.

## Phase 6: Multi-Platform Video Link Inspector - 2026-10-14 / Complete

### Created Files

- `src/utils/videoParser.ts`: Typed validation and platform detection for YouTube watch/short/live, TikTok video, and Instagram reel/post URLs.
- `src/tools/video-downloader/index.ts`: Auto-discovered tool manifest.
- `src/tools/video-downloader/VideoDownloaderTool.tsx`: Safe link inspection UI, optional official YouTube oEmbed metadata, privacy notice, and authorized platform handoff.
- `tests/unit/videoParser.test.ts`: Parser coverage for supported and invalid URLs.

### Modified Files

- `src/styles/globals.css`: Added responsive link inspector, preview card, thumbnail, and privacy-note styles.

### Key Architectural Decisions

- This phase intentionally does not scrape platforms, remove watermarks, bypass access controls, or generate unauthorized direct-download links.
- The tool validates links locally and uses YouTube’s official oEmbed endpoint only for optional public metadata. TikTok and Instagram metadata remains unavailable unless an authorized API is configured.
- The handoff opens the original platform URL so users can use official sharing/export permissions for content they own or are authorized to download.
- Valid inspections are recorded as metadata-only local history entries; media content is never stored.

### Validation

- `npm run lint` passed.
- `npm test` passed: 14 tests across 7 files.
- `npm run build` passed.
- `npm run test:e2e` passed: 2 Chromium smoke tests.

## Phase 5: Release & Deployment - 2026-10-14 / Complete

### Created Files

- `Dockerfile`: Multi-stage Node 20 build and unprivileged Nginx 1.27 runtime on port 8080.
- `nginx.conf`: SPA fallback, gzip, immutable asset caching, security headers, and `/health`.
- `.dockerignore`: Excludes dependencies, build output, secrets, and local test artifacts from Docker context.
- `DEPLOYMENT.md`: Docker, Vercel/Netlify, ECS, environment, monitoring, and security deployment guidance.
- `RELEASE_CHECKLIST.md`: Versioning, validation, deployment, privacy, and rollback checklist.
- `src/utils/monitoring.ts`: Provider-neutral global error and unhandled-rejection reporting hook.
- `tests/unit/monitoring.test.ts`: Monitoring hook coverage.

### Modified Files

- `.github/workflows/ci.yml`: Added Chromium installation and Playwright E2E execution to pull request/main validation.
- `src/main.tsx`: Installs the global monitoring hook without collecting file contents.

### Key Architectural Decisions & Exports

- The root `Dockerfile` and `nginx.conf` are the canonical release container entrypoints; the existing `docker/` files remain for compatibility with earlier documentation.
- The runtime listens on port `8080`, runs as the Nginx user, and exposes `GET /health` for load balancers and uptime monitors.
- Security headers include CSP, `X-Frame-Options`, MIME sniffing protection, referrer policy, permissions policy, and HSTS. HTTPS must be enforced by the ingress before enabling HSTS in production.
- Monitoring is provider-neutral. `configureErrorReporter` can connect to an approved provider, while the default behavior is no-op and never transmits user files.
- CI now validates lint, unit tests, production build, and Chromium E2E tests.

### Validation

- `npm run lint` passed.
- `npm test` passed: 11 tests across 6 files.
- `npm run build` passed.
- `npm run test:e2e` passed: 2 Chromium smoke tests.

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
