# PHASES.md — Product Development Roadmap

**Product:** Ultimate Web Tools  
**Architecture:** Modular, client-side application  
**Frontend:** React + Vite + TypeScript  
**Processing:** Local-first, browser-based  
**Backend:** Not required for the initial release  
**Role:** Canonical development roadmap
**Status snapshot:** 2026-10-30, based on repository inspection and recorded validation evidence

---

# 1. Product Direction

Ultimate Web Tools is a modular, privacy-first productivity platform for document, image, and general-purpose utilities.

The goal is to build a reliable shared foundation that allows tools to remain independently maintainable while reusing common infrastructure for:

- File intake and validation.
- Processing coordination.
- Progress and job status.
- Error handling and recovery.
- Output validation and downloads.
- Accessibility and consistent user experience.

The platform should grow incrementally. Reliability, privacy, and maintainability take priority over feature quantity.

## 1.1 Development Principles

1. Build the foundation before dependent features.
2. Implement one logical milestone at a time.
3. Reuse existing functionality before creating new abstractions.
4. Keep tool-specific logic isolated.
5. Lazy-load tool interfaces and heavy dependencies.
6. Keep processing local unless an explicitly approved feature requires remote processing.
7. Test actual functionality, including failure cases.
8. Resolve blocking technical decisions before committing to an implementation.
9. Preserve working behavior and avoid unrelated refactoring.
10. Never mark incomplete, simulated, or unverified functionality as complete.

## 1.2 Project Document Authority

Use the project documents for their respective responsibilities:

| Document                       | Responsibility                                                        |
| ------------------------------ | --------------------------------------------------------------------- |
| [`../AGENTS.md`](../AGENTS.md) | Rules governing AI coding agents                                      |
| `REQUIREMENTS.md`              | Product requirements and acceptance criteria                          |
| `ARCHITECTURE.md`              | System structure and technical boundaries                             |
| `DECISIONS.md`                 | Approved decisions, implementation choices, and unresolved questions  |
| `PHASES.md`                    | Canonical development sequence, milestones, status, and exit criteria |

`REQUIREMENTS.md` defines what the product must do. `ARCHITECTURE.md` defines how it should be structured. This roadmap defines the order in which it should be developed.

If documents conflict, identify the conflict and resolve it before making consequential changes.

---

# 2. Platform Scope

The platform is organized into five areas:

| Area              | Responsibility                                                          |
| ----------------- | ----------------------------------------------------------------------- |
| Application shell | Navigation, home page, routing, tool discovery, shared layout           |
| Document tools    | Word-to-PDF and PDF utilities                                           |
| Image tools       | Image editing, conversion, resizing, and compression                    |
| Shared core       | File management, processing, validation, progress, errors, and export   |
| Platform quality  | Privacy, security, accessibility, performance, testing, and persistence |

## 2.1 Architecture Rules

- Tool modules belong under `src/tools/<tool-name>/`.
- Shared infrastructure belongs under the established `src/core/` modules.
- Tools may depend on core infrastructure.
- Tools must not import other concrete tools.
- Core must not depend on concrete tools.
- Tool-specific processing libraries must remain isolated.
- Tool interfaces and heavy processing dependencies must be lazy-loaded.
- Shared abstractions must be justified by actual reuse or demonstrated architectural need.

Do not create empty folders, speculative systems, or unnecessary abstractions merely to match a proposed structure.

---

# 3. Phase Overview

The dependency plan is:

- Phase 0 precedes substantial tool and platform work.
- Phase 1 builds the shared primitives required by the initial tools.
- Phases 2 and 3 depend on Phase 1 and may proceed independently of each other. Their implementation-specific rendering decisions remain subject to [`DECISIONS.md`](DECISIONS.md).
- Phases 4 and 5 are P1 expansions after the initial P0 release gate; they are not prerequisites for that release.
- Phase 6 is P2 and may be delivered incrementally; it does not imply that local project persistence is required for the initial release.
- Phase 7 is future scope and requires separate product approval.

| Phase | Milestone             | Priority | Status      | Implemented / partial                                                                                                                                                                                                                                                                                       | Verified evidence                                                                                                                                                                                                                                                                        | Missing / blocked                                                                                                                                                                                                                                      |
| ----- | --------------------- | -------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0     | Foundation            | P0       | VERIFIED    | Shell, routes, typed manifests, eager lightweight manifest discovery, lazy tool components, required-field/ID/route/format validation, isolated invalid registrations, route error recovery                                                                                                                 | Dev server HTTP 200; production build, typecheck, ESLint; registry unit tests; lazy loading, failed import/render recovery, file-tool and navigation E2E tests (2026-10-30)                                                                                                              | No Phase 0 exit criteria remain open. Cross-browser and full WCAG conformance are not claimed by this validation                                                                                                                                       |
| 1     | Platform foundation   | P0       | IN PROGRESS | Shared metadata/signature validation, output integrity and download helpers; Word-to-PDF selection removal/clearing and stage-based indeterminate progress; DOCX canvas-dimension rejection                                                                                                                 | 94 unit tests and all 105 E2E tests passed across Chromium, Firefox, and Playwright WebKit; generated 12 MP JPEG and 24 MP WebP load/export probes passed sequentially in all three engines; TypeScript, ESLint, and production build passed (2026-10-31)                                | Generated fixtures only; no representative corpus, lower-memory device, native Safari, or process-memory accumulation measurement; input byte/pixel caps remain deferred (D6)                                                                          |
| 2     | Word-to-PDF           | P0       | IN PROGRESS | DOCX-only validation, independent sequential outcomes, indeterminate stages, PDF integrity, individual/ZIP downloads, render-height rejection, disclosed generated-fixture-tested formatting subset                                                                                                         | Generated fixture verified Mammoth HTML for headings, bold/italic, flat bullets, simple table, and hyperlink; the DOCX conversion E2E workflow passed in Chromium, Firefox, and Playwright WebKit. Mixed batches, multi-page content, and resource rejection also exercised (2026-10-31) | Representative DOCX/Word comparison corpus, embedded images, nested lists, headers/footers, page setup, custom fonts, complex layouts, exact pagination, and representative fidelity remain open; **BLOCKED:** approve rendering strategy (D2)         |
| 3     | Image editor          | P0       | IN PROGRESS | Canvas preview/export; crop coordinates and presets; pixel/percentage resizing; filename customization; fit-to-screen, high-DPI, and transparency preview; rotation, flips, filters, undo/redo, reset; overlay layers, brush/text/shape annotations, blend/opacity controls, and adjustment presets/sliders | Prior image load/export and resource probes are recorded below. New annotation/layer/adjustment workflows and responsive editor layout have not been run through the newly added focused E2E coverage.                                                                                   | Recent crop/reset/resize/name/preview, dimension validation, and new layer/annotation behaviors need verification; representative image fidelity, lower-resource and native Safari workflows remain open; **BLOCKED:** approve rendering strategy (D1) |
| 4     | PDF toolkit           | P1       | NOT STARTED | None found                                                                                                                                                                                                                                                                                                  | None                                                                                                                                                                                                                                                                                     | All phase deliverables                                                                                                                                                                                                                                 |
| 5     | Advanced image tools  | P1       | IN PROGRESS | Batch PNG/JPEG/WebP conversion, GIF first-frame input, resizing, quality controls, optimization presets, background-color transparency controls, configurable limited-palette SVG tracing, and a local collage maker with grid/feature/masonry/filmstrip/Polaroid layouts and PNG export                    | Full unit suite (148 tests) passed; final collage/registry unit checks (12 tests) and six collage E2E cases passed across Chromium, Firefox, and Playwright WebKit; TypeScript, ESLint, and production build passed                                                                      | Representative image quality, animation preservation, advanced codecs, large-count device limits, and native Safari behavior remain limited or unverified                                                                                              |
| 6     | User workspace        | P2       | IN PROGRESS | Theme, favorites with cross-tab updates, recent tools, paginated metadata-only local activity history; shared loading/confirmation/toast feedback; app-shell offline/recovery notices; generic unsaved-work navigation guard                                                                                | Latest run: 94 unit tests and 105 E2E tests passed across Chromium, Firefox, and Playwright WebKit; TypeScript, ESLint, and production build passed (2026-10-31)                                                                                                                         | Full operation history, project persistence and storage management remain absent or unverified; manual screen-reader/full WCAG conformance and native Safari remain open                                                                               |
| 7     | Professional platform | Future   | DEFERRED    | None found                                                                                                                                                                                                                                                                                                  | None                                                                                                                                                                                                                                                                                     | Requires separate product approval                                                                                                                                                                                                                     |

**Priority definitions:**

- **P0:** Required for the initial usable release.
- **P1:** Important product expansion after core functionality is stable.
- **P2:** Optional enhancement that can follow later.
- **Future:** Requires a separate product and technical decision.

The phase order is a dependency plan, not a fixed schedule. A phase may be adjusted when technical evidence or project requirements justify it. Statuses below reflect the repository and recorded evidence, not checkboxes copied from earlier roadmaps.

### Status evidence snapshot

- The 2026-10-30 validation passed all 38 unit tests, all 11 Chromium end-to-end tests, TypeScript checking, ESLint, the production build, and a development-server HTTP smoke check.
- The Phase 1 foundation work on 2026-10-30 passed all 57 unit tests, all 14 Chromium end-to-end tests, TypeScript checking, ESLint, Prettier on changed implementation/tests, and the production build.
- Phase 0 exit criteria have implementation and executed validation evidence. This does not establish cross-browser support, full WCAG conformance, performance limits, or DOCX/image fidelity.
- Phase 0 is VERIFIED. Other phase statuses remain independent and are not implied complete by the foundation results.

### Cross-cutting quality-of-life implementation

The shared quality-of-life work reuses existing tool-specific states rather than adding a global job
or notification manager. Implemented behavior includes lazy-tool skeletons, accessible dismissible
toasts, destructive-action dialogs, local activity/favorite feedback, offline and connection-restored
notices, explicit YouTube metadata disclosure/retry, and a generic navigation guard for unsaved image
edits. Service Worker updates wait for confirmation before replacing a live app instance. Word-to-PDF
keeps file-level outcomes, safe retries, confirmed queue clearing with explicit completion feedback, and truthful
download-initiation feedback; the image editor reports local loading/decode failures, validates
exports, reports missing Canvas/browser capabilities and preview-render failures, confirms
replacement of unexported edits, and retains undo/redo. Catalog search has a one-action filter reset,
query-matching alternatives when active filters hide matches, and favorite-change undo. Video URL
validation is associated with its field and supports keyboard form submission. The video/link
inspector also checks URL structure against local warning heuristics and a limited official-domain
list; short-link destinations and malware/reputation status remain unverified.

Chromium E2E coverage verifies key keyboard/dialog, mobile viewport, reduced-motion preference,
offline recovery, and network retry flows. This is not a claim of manual assistive-technology
verification, full WCAG conformance, cross-browser equivalence, or that progressive decoding is
available for local image files. Account sessions, remote synchronization, automatic network retry
queues, and related-tool suggestions requiring unapproved tool mappings are not applicable to the
current local-first feature set.

After adding focused browser coverage for Service Worker update confirmation and activation, clearing
all discovery filters, undoing favorite changes, unavailable Canvas feedback, and repeat-cycle
resource cleanup, the 2026-10-31 full validation passed all 94 unit tests, all 34 Chromium E2E tests,
two focused Firefox tests, and two focused Playwright WebKit tests. TypeScript, ESLint, production
build, Prettier checks on touched files, and `git diff --check` passed. The cross-engine tests cover
three repeated generated DOCX conversions and three tiny PNG edit/export cycles per engine; they
verify generated PDF signatures, temporary DOM/canvas cleanup, and object-URL balance. They do not
measure process memory or establish representative-file behavior. Word-to-PDF and PDF toolkit
dependencies are split into lazy chunks, and the production build emits no chunk-size warning.
Native Safari, lower-memory hardware, representative documents
and photos, manual screen-reader/full WCAG, and broad non-Chromium workflows remain unverified.

---

# 4. Phase 0 — Foundation

<badge color="info">P0 · Initial foundation</badge>

**Status: VERIFIED.** The typed manifest contract, required-field/identifier/optional-format validation, duplicate ID and derived-route detection, invalid-manifest isolation, lazy component loading, and route-level import/render recovery are implemented. The development server, build, typecheck, lint, registry tests, and critical browser flows were verified on 2026-10-30. This status does not claim full WCAG conformance or cross-browser coverage.

## Objective

Establish a clean, maintainable application foundation before implementing substantial tools.

## Scope

### Application setup

- Establish the React, Vite, and TypeScript application.
- Enable TypeScript strict mode.
- Configure project scripts and development tooling.
- Establish consistent code formatting and linting.
- Configure environment and build settings.
- Remove obsolete or unused scaffolding where safe.

### Application shell

- Implement the main application layout.
- Establish routing and route-level error handling.
- Create the home page structure.
- Establish navigation and responsive layout foundations.
- Define design tokens and global styles.
- Establish consistent typography, spacing, and component conventions.

### Tool registry

- Use the minimum manifest contract in [`ARCHITECTURE.md`](ARCHITECTURE.md): unique `id`, `name`, `description`, `icon`, valid `category`, `keywords`, and a lazy-loaded `component`. The current route is derived as `/tools/<id>`.
- Add input/output format and capability metadata only when the catalog needs it; advertise only verified behavior.
- Establish tool discovery.
- Validate required manifest fields and unique identifiers and derived routes.
- Support lazy-loaded tool components.
- Handle missing or invalid tool modules safely.

### Initial shared UI

Implement only the reusable primitives needed by the application shell, such as:

- Buttons.
- Cards.
- Basic inputs.
- Dialogs where needed.
- Notifications.
- Loading and empty states.
- Error boundaries.

Prefer existing project components and dependencies over introducing duplicates.

## Deliverables

- Working application shell.
- Configured TypeScript and development tooling.
- Initial design system.
- Routing and navigation.
- Tool manifest contract aligned with [`ARCHITECTURE.md`](ARCHITECTURE.md) and F4 in [`REQUIREMENTS.md`](REQUIREMENTS.md).
- Validated tool registry.
- At least one minimal example tool.
- Initial test and build configuration.

## Exit Criteria

- [x] Development server starts successfully.
- [x] Production build succeeds.
- [x] Type checking passes.
- [x] Linting passes.
- [x] Application routes work.
- [x] Main navigation exposes accessible roles and labels in the exercised browser flows.
- [x] A tool can be registered through its module manifest.
- [x] Tool pages are lazy-loaded.
- [x] Required manifest fields, identifiers, optional format metadata, and unique derived routes are validated.
- [x] Invalid manifest values are isolated, reported on the catalog, and do not prevent valid registrations.
- [x] Failed tool imports and rendering are contained with an accessible catalog recovery link.
- [x] Processing libraries remain in lazy tool chunks rather than being eagerly loaded by the shell.

**Gate:** Do not begin building substantial processing workflows until the application shell and registry contract are stable.

---

# 5. Phase 1 — Platform Foundation and Shared Tool Engine

<badge color="info">P0 · Core infrastructure</badge>

**Status: IN PROGRESS.** The initial tools use shared file metadata/signature validation and output/download
helpers; Word-to-PDF rejects unsupported inputs before queueing and verifies generated PDFs, while the Image Editor
checks input signatures and selected export formats. Its DOCX queue supports per-file removal and clearing, and
reports reading, parsing, PDF generation, and output-checking stages using indeterminate progress rather than
invented percentages. The 2026-10-31 full validation passed 94 unit tests and all 105 E2E tests across Chromium,
Firefox, and Playwright WebKit, along with TypeScript, ESLint, and production build. Prettier checks passed for the
changed test and D6 decision record; the existing wide aligned roadmap table retains its current formatting.
Generated-fixture repeat-cycle and 12 MP JPEG/24 MP WebP load/export coverage passed sequentially in all three
engines. The synthetic
image probes observed maximum 50 ms heartbeat intervals of 836 ms in Chromium, 355 ms in Firefox, and 2.04 seconds
in Playwright WebKit during 24 MP input/export. This is an event-loop responsiveness observation, not a memory
measure or representative-photo result; the generated WebP compressed below 165 KB. Selection management and
truthful progress criteria are satisfied. Resource probes found blank PDF output for an oversized DOCX; the converter now rejects documents
whose projected render height exceeds the 32,767-pixel guard. D6 records generated-file measurements and
limitations. Input byte/image-pixel caps remain deferred, and representative corpus, lower-memory device, native
Safari, and process-memory accumulation remain unverified. Phase 1 therefore remains IN PROGRESS. A centralized
coordinator or generic queue is not an exit requirement.

## Objective

Build the smallest reliable shared infrastructure required by the initial document and image tools.

Avoid creating a generic framework with speculative capabilities. Generalize only where the initial tools demonstrate a real shared requirement.

## 5.1 Home and Tool Discovery

Implement:

- Tool catalog.
- Category navigation.
- Tool names and descriptions.
- Supported input and output information where declared and verified.
- Responsive tool cards.
- Basic tool navigation.
- Useful empty and unavailable states.

Search, favorites, popularity rankings, and recently used tools may be expanded later according to their P2 requirements.

Do not introduce analytics to calculate popular tools without an explicit product decision.

## 5.2 Shared File Management

Implement reusable file-management capabilities:

- File picker.
- Drag-and-drop.
- Multiple-file selection.
- File removal.
- Selection clearing.
- File metadata inspection.
- File size and format presentation.
- Image dimensions and previews where useful.
- Reordering when operation order matters.
- Clipboard image paste where supported.

Validation must consider:

- Supported formats.
- File signatures where practical.
- File size limits.
- Empty and malformed inputs.
- Browser capability limitations.
- Duplicate filenames.
- Resource constraints.

Never rely exclusively on file extensions or MIME information.

## 5.3 Shared Processing Infrastructure

Establish the minimum processing conventions and neutral helpers the initial tools actually share. Each tool may retain its own processing state and algorithms.

Recommended job lifecycle:

- `queued`
- `validating`
- `processing`
- `finalizing`
- `completed`
- `failed`
- `cancelled`

Implement only where justified by the initial workflows:

- Job creation and identity.
- Per-file processing state.
- Processing concurrency limits.
- Progress reporting.
- Structured errors.
- Cancellation where genuinely supported.
- Safe retry behavior.
- Independent batch failure handling.
- Output validation.
- Download preparation.
- Temporary resource cleanup.

Use Web Workers for expensive operations where practical.

Do not report fabricated progress or expose cancellation when the underlying operation cannot be stopped.

## 5.4 Shared Export and Download

Provide reusable capabilities for:

- Individual file downloads.
- Safe filename generation.
- Duplicate filename handling.
- Batch ZIP generation where appropriate.
- Output metadata.
- Output validation.
- Download failure handling.
- Temporary resource cleanup.

## 5.5 Tool Contract and Shared UX

Define a consistent tool workflow:

**Select → Validate → Configure → Preview (when applicable) → Process → Review → Download**

Each tool owns its:

- Interface.
- Validation rules.
- Processing implementation.
- Configuration.
- Tool-specific errors.
- Tests.

Core provides only genuinely shared infrastructure.

## 5.6 Platform Quality

Establish:

- Responsive layout patterns.
- Keyboard accessibility.
- Visible focus states.
- Accessible notifications.
- Loading, empty, success, and error states.
- Unit and integration test conventions.
- Initial end-to-end test structure.
- Privacy and resource-management practices.

PWA support should be introduced only when the application shell and caching strategy are stable.

Do not require a general-purpose processing coordinator, queue, or adapter framework. See D4 in [`DECISIONS.md`](DECISIONS.md); implement shared orchestration only when demonstrated reuse warrants it.

## Deliverables

- Shared file intake.
- Shared file metadata utilities.
- Shared validation primitives.
- Consistent lifecycle semantics in the tools that process files.
- Shared error handling.
- Safe shared download/export helpers where the initial tools demonstrate common behavior.
- Reusable notifications.
- Tool implementation conventions.
- Test infrastructure.

## Exit Criteria

- [x] Multiple files can be selected and managed, including removal and clearing.
- [x] Invalid files receive clear feedback.
- [x] Processing jobs expose accurate queued, processing, completed, rejected, and failed states in the exercised flows.
- [x] Progress is honest and meaningful.
- [x] Failures are isolated between files in the exercised DOCX batch.
- [x] Cancellation is not offered for operations that cannot be stopped.
- [x] Successful outputs can be downloaded.
- [x] Download object URLs are cleaned after the click; image preview URLs and temporary conversion DOM are cleaned on replacement, failure, or completion.
- [x] Shared infrastructure is covered by relevant unit and E2E tests.
- [x] Both initial file tools consume shared validation, integrity, or download infrastructure.
- [ ] Resource failure behavior is validated with representative browser/device inputs; any hard size cap must be supported by product requirements or measured evidence (D6). Generated-file probes and a DOCX render-dimension guard are recorded, but representative documents, lower-memory devices, non-Chromium engines, and repeated runs remain untested.

**Gate:** The initial document and image tools must be able to use the shared infrastructure without introducing unnecessary coupling.

---

# 6. Phase 2 — Word to PDF

<badge color="info">P0 · First production tool</badge>

**Status: IN PROGRESS.** A local DOCX conversion path, independent sequential batch outcomes, pre-queue rejection of legacy `.doc` and signature mismatches, PDF output checks, individual downloads, and ZIP downloads are implemented. A generated feature fixture verifies conversion of headings, basic bold/italic styling, a flat bulleted list, a simple table, and a hyperlink through Mammoth; Chromium E2E confirms that the fixture produces a non-empty PDF page image. The full checks pass: 61 unit tests, 22 Chromium E2E tests, TypeScript, lint, formatting, and production build. This remains narrow generated-fixture evidence, not a representative corpus or Word fidelity comparison. D2 remains unresolved, and the full F1 criteria are not satisfied. No input-byte limit is configured (D6).

## Objective

Deliver a dependable DOCX-to-PDF workflow with clearly documented formatting support.

Prioritize conversion accuracy, output integrity, and understandable limitations over a large number of settings.

## 6.1 Technical Decision Gate

Before approving or expanding the current conversion engine:

- Evaluate the existing Mammoth-to-HTML and html2pdf.js path against alternatives where justified.
- Test browser DOCX-to-HTML conversion and PDF generation.
- Establish a representative compatibility test corpus.
- Identify unsupported formatting features.
- Evaluate pagination and font limitations.
- Document any approved rendering strategy in [`DECISIONS.md`](DECISIONS.md), keeping the decision unresolved until the evidence gate is met.

DOCX-to-HTML conversion is not equivalent to Microsoft Word rendering.

The rendering strategy remains unresolved under D2 in [`DECISIONS.md`](DECISIONS.md). Do not claim Word-equivalent fidelity. The current UI discloses a generated-fixture-tested subset, not an approved general compatibility profile. Do not approve the current engine until representative documents and the documented fidelity comparisons have been evaluated.

## 6.2 Input and Validation

Implement `.docx` only:

- `.docx` file selection.
- Drag-and-drop.
- Multiple-file batches.
- File metadata display.
- Validation before conversion.
- Unsupported and corrupted file detection where practical.
- Clear validation errors.

Handle empty, unreadable, encrypted, unsupported, and resource-intensive documents appropriately.
Reject legacy `.doc` before it enters the conversion queue unless support is separately implemented and tested.

## 6.3 Conversion

Implement tested handling for supported document structures:

- Headings.
- Paragraphs.
- Text formatting.
- Lists.
- Tables.
- Images.
- Hyperlinks.
- Page breaks.
- Headers and footers.
- Supported page layouts.

Document limitations for features that cannot be reproduced reliably. The current tested fixture does not cover embedded images, nested lists, headers/footers, page settings, custom fonts, or complex layouts; page-break and exact pagination fidelity are not promised.

## 6.4 Configuration

Provide reliable defaults.

Add settings only when supported by the conversion implementation:

- Page size.
- Orientation.
- Margins.
- Scaling.
- Output filename.

## 6.5 Batch Processing

Implement:

- Independent per-file conversion.
- Per-file status.
- Measurable progress where available.
- Honest indeterminate progress otherwise.
- Cancellation where supported.
- Safe retry behavior.
- Independent success and failure reporting.

One failed document must not invalidate successful conversions.

## 6.6 Output

Implement:

- PDF output validation.
- Individual downloads.
- ZIP download for successful batch results.
- Duplicate filename handling.
- Output integrity checks.
- Clear export failure messages.

## 6.7 Testing

Use representative DOCX fixtures:

- Simple documents.
- Formatted documents.
- Tables.
- Images.
- Lists.
- Page breaks.
- Complex layouts.
- Malformed documents.
- Unsupported features.

Add fidelity regression tests and document known rendering differences. The generated fixture exercises only headings, basic inline emphasis, a flat bulleted list, a simple table, and a hyperlink. It does not complete the representative corpus or D2 decision gate.

## Deliverables

- Functional DOCX-to-PDF tool.
- Documented compatibility profile.
- Conversion engine.
- Conversion settings.
- Batch processing.
- Individual and ZIP downloads.
- Validation and error handling.
- Representative test corpus.

## Exit Criteria

- [ ] Supported DOCX files convert successfully.
- [ ] Invalid and unsupported files fail clearly.
- [ ] Mixed-success batches work independently.
- [ ] Successful PDFs pass output validation.
- [ ] Individual downloads work.
- [ ] ZIP downloads work.
- [ ] Duplicate filenames are handled safely.
- [ ] Known fidelity limitations are documented.
- [ ] Regression tests pass.
- [ ] Original uploaded files remain unchanged.

**Gate:** Do not advertise complete Word compatibility unless the supported formatting profile has been demonstrated through testing.

---

# 7. Phase 3 — Image Editor

<badge color="info">P0 · Second production tool</badge>

**Status: IN PROGRESS.** The current editor supports pointer-based freeform crop selection, numeric crop coordinates, ratio presets (1:1, 4:3, 3:2, 16:9, and source ratio), output resizing by pixel dimensions or percentage with optional aspect-ratio locking, customizable export filenames, responsive fit-to-screen preview, high-DPI rendering (capped at 2× device pixel ratio), transparency visualization, rotation, flips, brightness/contrast/saturation and other supported filters, zoom/pan, undo/redo, reset-to-original, and MIME/signature/dimension validation on export. The editor includes structured overlay layers with visibility, naming, ordering, opacity, duplication, and common Canvas blend modes; multiple additional locally loaded image layers with numeric positioning/resizing; overlay-object selection, deletion, and click-to-erase; brush strokes, directly placed text with in-place re-editing, selectable font families, sizes, and colors for new or selected text, drag-to-move and handle/keyboard resizing, geometric shapes, adjustment presets and sliders, keyboard shortcuts, and focused, scrollable inspector panels for transform, view, layers, drawing, adjustments, and export. Focused unit and E2E coverage includes layer duplication/blending, editing interactions, responsive layout, and annotation pixels in exported output. Automatic subject identification/selection, AI-powered generation, Neural Filters, complex selections/masks, healing/clone, 3D, video editing, arbitrary script execution, and proprietary project-file compatibility are not implemented. Representative image fidelity, lower-resource devices, native Safari, and the complete acceptance criteria remain open. D1 remains unresolved; the feature expansion is not approval of a long-term rendering strategy.

## Objective

Deliver a practical browser-based image editor with dependable editing operations, reversible changes, and reliable export.

## 7.1 Technical Decision Gate

Before approving or expanding the current editor architecture:

Evaluate:

- Fabric.js.
- Konva.
- Native Canvas API.
- Hybrid approaches.

Build a small prototype covering:

- Image loading.
- Crop.
- Resize.
- Rotate.
- Flip.
- Basic adjustments.
- Undo and redo.
- Export.

Evaluate:

- Editing requirements.
- Performance.
- Large-image behavior.
- State management.
- Serialization.
- React integration.
- Bundle size.
- Accessibility.
- Licensing and maintenance.

Document the decision in [`DECISIONS.md`](DECISIONS.md).
The existing Canvas implementation is not an approved long-term strategy; see D1 in [`DECISIONS.md`](DECISIONS.md).

## 7.2 Image Loading and Canvas

Implement:

- Image upload.
- Image preview.
- Canvas initialization.
- Zoom and pan.
- Fit-to-screen.
- Actual-size viewing where practical.
- High-DPI rendering.
- Transparency preview.
- Correct orientation handling.

Preview rendering must not unintentionally reduce export resolution.

## 7.3 Editing Operations

Implement:

- Crop.
- Aspect-ratio presets.
- Resize by dimensions.
- Resize by percentage.
- Aspect-ratio locking.
- Rotation.
- Horizontal flip.
- Vertical flip.
- Supported filters.
- Supported image adjustments.

## 7.4 Editing State

Implement:

- Original image preservation.
- Undo.
- Redo.
- Reset to original.
- Consistent operation state.
- Safe handling of failed operations.
- Defined editing-session behavior.

Prefer non-destructive editing where practical.

Avoid expensive full-image copies for every editing operation.

## 7.5 Export

Implement:

- Export of current editing state.
- Supported output formats.
- Dimension controls.
- Quality settings where applicable.
- Filename customization.
- Output validation.
- Transparency handling.
- Temporary resource cleanup.

## 7.6 Testing

Test:

- Crop and resize accuracy.
- Rotation and flip.
- Undo and redo.
- Transparency.
- Large images.
- Unusual dimensions.
- Unsupported formats.
- Image orientation.
- Export integrity.
- Resource cleanup.

## Deliverables

- Functional image editor.
- Canvas and rendering architecture.
- Editing operations.
- Undo/redo.
- Original-image restoration.
- Export workflow.
- Image operation tests.

## Exit Criteria

- [ ] Images can be loaded and previewed.
- [ ] Required editing operations work.
- [ ] Undo and redo behave correctly.
- [ ] Reset restores the original.
- [ ] Export matches selected settings.
- [ ] Transparency is handled correctly where supported.
- [ ] Large and unsupported inputs fail gracefully.
- [ ] Temporary rendering resources are cleaned up.
- [ ] Critical editing workflows pass tests.

**Gate:** The editor must perform real image transformations. UI controls that only change visual state do not count as implemented functionality.

---

# 8. Phase 4 — PDF Toolkit

<badge color="info">P1 · Document expansion</badge>

**Status: NOT STARTED.** No PDF manipulation tool is present in the inspected tool registry. Start only after the P0 release gate and applicable file/export requirements are satisfied.

## Objective

Expand the document-processing capabilities with focused PDF tools built on verified shared infrastructure.

## 8.1 Initial PDF Tools

Prioritize:

1. Merge PDF.
2. Split PDF.
3. Rotate PDF pages.
4. Reorder PDF pages.
5. Remove PDF pages.
6. Extract selected pages.
7. Compress PDF where meaningful.
8. Add watermarks.
9. Add page numbers.
10. Crop PDF pages.

Each tool should have a clear input, configuration, processing, preview where appropriate, and export workflow.

## 8.2 PDF Preview

Implement reusable PDF preview and navigation capabilities where required.

Consider:

- Page rendering.
- Page navigation.
- Page selection.
- Page ordering.
- Zoom.
- Large-document performance.

Lazy-load PDF processing and rendering dependencies.

## 8.3 Advanced PDF Capabilities

Evaluate separately:

- Password protection.
- PDF conversion.
- OCR.
- Metadata editing.
- PDF repair.
- Document comparison.
- Annotations.
- Redaction.

These features must not be treated as simple extensions of basic PDF manipulation.

**Security requirement:** Redaction must permanently remove the underlying content. Drawing a black rectangle over text is not secure redaction.

## Deliverables

- Initial PDF toolkit.
- Reusable PDF preview where applicable.
- PDF processing utilities.
- Individual tool interfaces.
- Output validation.
- Relevant automated tests.

## Exit Criteria

- [ ] Each released PDF tool performs its advertised operation.
- [ ] Inputs and outputs are validated.
- [ ] Large documents are handled within documented limits.
- [ ] Failures are isolated and understandable.
- [ ] Downloads work correctly.
- [ ] Privacy and security requirements are verified.
- [ ] Critical workflows have automated coverage.

**Gate:** Advanced PDF features require their own technical investigation and acceptance criteria before implementation.

---

# 9. Phase 5 — Advanced Image Tools

<badge color="info">P1 · Image expansion</badge>

**Status: IN PROGRESS.** Image tools include batch PNG/JPEG/WebP conversion, GIF first-frame input, dimension and quality controls, optimization presets, configurable solid-color background removal, limited-palette pixel-traced SVG output, and a local collage maker with five layout styles and PNG export. Focused converter and collage workflows passed across Chromium, Firefox, and Playwright WebKit on 2026-11-01. This phase remains incomplete because representative image fidelity, animated GIF preservation, advanced codecs, large-count device limits, and native Safari behavior are not established.

## Objective

Expand image capabilities beyond the interactive editor.

This phase includes dedicated conversion, compression, batch, and optimization workflows.

## 9.1 Image Conversion

Implement supported conversion workflows for:

- PNG.
- JPEG.
- WebP.
- SVG output through limited-palette pixel tracing.
- GIF input for its decoded first frame only.

Requirements:

- Output format selection.
- Format-specific validation.
- Quality controls where applicable.
- Transparency handling.
- Output dimension controls.
- Filename customization.
- Actual output metadata.
- Solid-color background removal with a chosen color, tolerance, and edge softness.
- Vector trace size and color-count controls for SVG output.

Do not advertise unsupported codec capabilities.

## 9.2 Image Compression

Implement:

- Quality adjustment for lossy formats.
- Output-size comparison.
- Original and output dimensions.
- Actual file-size reporting.
- Before/after preview where practical.

Never promise that conversion or compression will always reduce file size.

## 9.3 Batch Image Processing

Implement:

- Multiple-image selection.
- Bulk conversion.
- Bulk resizing.
- Bulk compression.
- Independent file statuses.
- Per-file error reporting.

## 9.4 Image Collage

The local collage maker accepts signature-validated PNG, JPEG, and WebP inputs, arranges them in
even-grid, featured-image, masonry-column, filmstrip-row, or Polaroid-style layouts, and exports a
validated PNG. It supports aspect presets, custom pixel dimensions, per-image drag-to-reposition
and mouse-wheel zoom, keyboard crop controls, spacing, background color, image reordering, and
output dimensions. Custom outputs are capped at 5,000 pixels per side and 20 megapixels. Focused
automated flows passed in
Chromium, Firefox, and Playwright WebKit on
2026-11-01. No universal image-count, memory, or native-Safari claim is established.

- Individual downloads.
- ZIP download.
- Safe duplicate filename handling.

Reuse shared processing and export infrastructure.

## 9.4 Optimization Presets

Introduce reusable presets where useful:

- Social media dimensions.
- Common image dimensions.
- Web optimization.
- Quality profiles.

Presets must expose their actual settings rather than hiding unexpected transformations.

## 9.5 Advanced Capabilities

Evaluate separately:

- Additional codecs.
- Image comparison.
- Image enhancement.
- Background removal.
- Metadata inspection and removal.

Background removal is a local solid-color key with adjustable tolerance and edge softness; it does
not identify arbitrary subjects or replace AI segmentation. SVG output is a limited-palette
pixel trace intended for flat artwork; photographic output is simplified and is not a faithful
resolution-independent vector reconstruction. Additional enhancement and segmentation features
require separate evaluation of processing requirements, licensing, privacy, performance, and
output quality.

Do not imply that a feature is locally processed if it requires a remote service.

## Deliverables

- Image conversion tool.
- Image compression tool.
- Bulk image processing.
- Optimization presets.
- Additional verified image capabilities.

## Exit Criteria

- [ ] Supported formats convert correctly.
- [ ] Quality controls behave as documented.
- [ ] Output sizes and dimensions are accurate.
- [ ] Transparency is handled correctly.
- [ ] Batch processing isolates individual failures.
- [ ] ZIP exports work.
- [ ] Resource usage remains within documented limits.
- [ ] Critical workflows pass tests.

---

# 10. Phase 6 — User Workspace

<badge color="info">P2 · Local persistence</badge>

**Status: IN PROGRESS (partial).** Theme preference, favorites, recently used tools, and paginated metadata-only local activity history are implemented. Recorded tests cover theme persistence and history clearing. Pagination navigation is covered by a new E2E case that has not yet been run; a manual browser smoke check verified page navigation, item counts, and narrow-screen width. The complete history workflow, operation metadata coverage, local project persistence, and storage management remain incomplete or unverified. These partial P2 features do not imply completion of the workspace phase or change P0/P1 priorities.

## Objective

Improve user continuity without compromising the local-first product model.

## 10.1 Local Preferences

Persist supported preferences such as:

- Theme.
- Favorites.
- Recent tools.
- User interface preferences.

Use the simplest appropriate browser storage mechanism.

## 10.2 Processing History

Implement:

- Recent operation history.
- Operation type.
- Timestamp.
- Completion status.
- Relevant non-sensitive metadata.
- History clearing.

Start with metadata-only history.

Do not retain original files by default.

## 10.3 Local Project Persistence

Evaluate:

- Save project state.
- Restore supported editing sessions.
- Autosave where justified.
- Recovery after accidental navigation or refresh.
- Storage limits.
- Storage eviction.
- User-controlled deletion.

Clearly explain what information is stored on the user's device.

## 10.4 Future Account Features

Accounts and cloud synchronization are not part of the default local-first architecture.

They require separate decisions covering:

- Authentication.
- Authorization.
- Storage.
- Synchronization.
- Retention.
- Deletion.
- Security.
- Privacy disclosure.

## Deliverables

- Local preference persistence.
- Favorites and recent tools.
- Processing history.
- Local project persistence where justified.
- Storage management controls.
- Privacy documentation.

## Exit Criteria

- [ ] Preferences persist across restarts.
- [ ] History displays accurate operation metadata.
- [ ] Users can clear supported stored data.
- [ ] Project restoration works for supported tools.
- [ ] Storage failures are handled gracefully.
- [ ] Stored data is documented.
- [ ] Original file contents are not retained unexpectedly.

---

# 11. Phase 7 — Professional Platform

<badge color="secondary">Future · Requires product approval</badge>

**Status: DEFERRED.** This phase remains optional future scope and is not authorized by the presence of candidate features in the archived roadmap.

## Objective

Evaluate optional advanced capabilities after the core platform is stable.

This phase is a collection of possible product directions, not a commitment to build all listed features.

## 11.1 Workflow Automation

Potential capabilities:

- Chaining compatible tools.
- Saved processing workflows.
- Reusable workflow presets.
- Batch workflow execution.
- Output validation between steps.
- Failure recovery.

Example:

`DOCX → PDF → Compress → ZIP`

Workflow automation must reuse verified processing contracts rather than tightly coupling individual tools.

## 11.2 Developer API

Evaluate:

- Public API.
- Programmatic file processing.
- API authentication.
- Usage limits.
- Documentation.
- Versioning.
- Security.
- Operational costs.

## 11.3 Team and Business Features

Potential capabilities:

- Team workspaces.
- Shared presets.
- Administrative controls.
- Subscription plans.
- Usage limits.

These require a separate business and technical proposal.

## 11.4 Optional Remote Processing

Consider remote processing only when browser capabilities cannot reasonably satisfy a demonstrated product requirement.

Potential use cases:

- High-fidelity DOCX rendering.
- Specialized OCR.
- Very large processing workloads.
- Features requiring server-side resources.

Any remote processing must include:

- Explicit user disclosure.
- Clear user choice.
- Secure transport.
- Isolated processing.
- Resource limits.
- Retention policy.
- Deletion behavior.
- Security review.

## 11.5 Monitoring and Analytics

Monitoring and analytics require explicit product approval.

- Never collect file contents.
- Minimize personal and sensitive metadata.
- Document collected information.
- Avoid unnecessary third-party tracking.
- Provide appropriate privacy disclosures.

## Exit Criteria

Every professional capability requires its own approved product scope, architecture decision, security review, requirements, and delivery plan.

---

# 12. Cross-Cutting Quality Requirements

These requirements apply throughout every phase.

## Privacy

- Process files on-device by default.
- Do not upload files automatically.
- Do not add telemetry or analytics without approval.
- Avoid unnecessary local persistence.
- Clean up temporary data.
- Document remote processing and storage behavior.

## Security

- Treat all user files as untrusted.
- Validate content and resource limits.
- Sanitize filenames.
- Safely handle active formats.
- Never execute user-supplied scripts.
- Review third-party dependencies.
- Protect archive processing against malicious inputs where applicable.

## Reliability

- Isolate file failures.
- Preserve successful outputs.
- Validate generated files.
- Report errors accurately.
- Support cancellation and recovery where technically possible.

## Performance

- Lazy-load tools and heavy libraries.
- Use Web Workers where appropriate.
- Limit concurrency.
- Avoid unnecessary binary copies.
- Manage memory.
- Clean up temporary resources.

## Accessibility and UX

- Follow the WCAG 2.1 AA target.
- Support keyboard interaction.
- Maintain visible focus.
- Use accessible labels and status messages.
- Provide consistent loading, empty, success, and error states.
- Support responsive layouts.

## Testing

- Unit-test critical logic.
- Integration-test shared infrastructure.
- End-to-end test critical workflows.
- Test malformed and unsupported inputs.
- Test mixed-success batches.
- Test output integrity.
- Test browser compatibility.
- Test resource cleanup.
- Perform accessibility and performance checks where applicable.

## Documentation

- Keep [`REQUIREMENTS.md`](REQUIREMENTS.md), [`ARCHITECTURE.md`](ARCHITECTURE.md), [`DECISIONS.md`](DECISIONS.md), and this roadmap synchronized.
- Document limitations.
- Update contracts when they change.
- Never mark unverified functionality as complete.

---

# 13. Phase Execution Protocol

Every phase must follow the same controlled development process.

## Before starting a phase

1. Read [`../AGENTS.md`](../AGENTS.md) and the relevant project documents: [`REQUIREMENTS.md`](REQUIREMENTS.md), [`ARCHITECTURE.md`](ARCHITECTURE.md), [`DECISIONS.md`](DECISIONS.md), and this canonical roadmap.
2. Inspect the current repository and existing tests.
3. Verify the actual implementation status.
4. Identify dependencies and unresolved technical decisions.
5. Break the phase into small, independently verifiable milestones.
6. Define acceptance criteria and test cases.
7. Confirm that prerequisites are satisfied.

## During implementation

1. Implement one logical milestone at a time.
2. Preserve existing working functionality.
3. Reuse established shared infrastructure.
4. Avoid unrelated refactoring.
5. Keep tool-specific logic isolated.
6. Run relevant validation after each meaningful change.
7. Record deviations and blockers.
8. Update documentation when contracts or behavior change.

## After completing a milestone

1. Execute the relevant tests.
2. Verify actual user-facing behavior.
3. Check failure cases.
4. Review privacy, security, accessibility, and performance.
5. Record validation results.
6. Update affected documentation.
7. Update roadmap status accurately.

Do not begin dependent milestones while required exit criteria remain unsatisfied.

---

# 14. Completion and Status Rules

Use these status definitions consistently:

| Status      | Meaning                                                                                       |
| ----------- | --------------------------------------------------------------------------------------------- |
| NOT STARTED | No implementation work has begun.                                                             |
| IN PROGRESS | Some implementation exists, but phase acceptance criteria are not all met.                    |
| IMPLEMENTED | Required functionality exists, but relevant verification is incomplete.                       |
| VERIFIED    | All applicable exit criteria have supporting implementation and executed validation evidence. |
| BLOCKED     | A dependency or required decision prevents the next milestone from proceeding.                |
| DEFERRED    | Work is explicitly future scope or postponed; it is not an active commitment.                 |

**Important:** Implemented does not mean verified.

Use the status consistently in the phase overview and each phase section. A phase with partial implementation remains `IN PROGRESS`; list what exists, what evidence supports it, what is missing, and any blocking decision. Do not infer verification from a successful build or from component presence.

A phase is complete only when:

- All required deliverables are implemented.
- All applicable exit criteria are satisfied.
- Relevant tests have actually passed.
- Known limitations are documented.
- No known critical regression remains.
- Relevant project documentation is synchronized.

A mockup, placeholder, partial implementation, or simulated interaction must never be marked verified.

---

# 15. Immediate Development Strategy

The initial development priority is:

1. **Phase 0:** Establish a stable application shell and tool registry.
2. **Phase 1:** Build the minimum reusable file and processing infrastructure.
3. **Phase 2:** Deliver a reliable DOCX-to-PDF workflow.
4. **Phase 3:** Deliver a functional image editor.
5. **Initial release gate:** Verify all P0 requirements, privacy behavior, critical workflows, and documented browser support.
6. **Phase 4 onward:** Expand the platform without compromising the reliability of existing tools.

The Phase 0 foundation is verified. The next development milestone is Phase 1: complete the minimum shared primitives needed by the initial tools. Phases 2 and 3 already contain implementations, but their decision gates and P0 acceptance criteria remain open. Do not begin P1 expansion simply because some preceding code exists; satisfy the release criteria in [`REQUIREMENTS.md`](REQUIREMENTS.md).

Deployment configuration and hosting are maintained separately from product acceptance. Docker, Vercel, or another deployment path is not a first-release requirement unless approved through a requirements change.

---

# Final Development Principle

Build Ultimate Web Tools as a dependable platform, not as a race to accumulate features.

**Complete foundations, verify real functionality, preserve user privacy, and expand only when the existing system is stable.**
