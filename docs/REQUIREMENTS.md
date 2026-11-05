# Product Requirements Specification (PRD)

**Product:** Ultimate Web Tools — Document & Image Utility Platform  
**Architecture:** Modular, client-side application  
**Frontend:** React + Vite + TypeScript  
**Processing model:** Local-first, browser-based  
**Backend:** Not required for the initial release  
**Document status:** Living specification  
**Priority model:** P0 / P1 / P2  
**Source of truth:** This document defines product requirements and expected behavior. Architecture and implementation decisions belong in their respective documents.

---

# 1. Product Overview

## 1.1 Vision

Ultimate Web Tools is a modular, privacy-first productivity platform that provides practical document, image, and general-purpose utilities through a consistent, accessible interface.

It should be more than a collection of independent converters. Tools should share reliable infrastructure for file intake, validation, processing, progress reporting, error handling, and exporting while keeping their individual interfaces and business logic independently maintainable.

## 1.2 Product Principles

The following principles guide product decisions and implementation:

1. **Privacy by default:** Process files locally whenever technically practical. Never silently upload user files.
2. **Reliability over feature quantity:** A smaller number of dependable tools is preferable to many incomplete tools.
3. **Honest capabilities:** Clearly communicate supported formats, limitations, and processing behavior.
4. **Consistent user experience:** Tools should follow recognizable interaction patterns.
5. **Independent tools:** Individual tools should be maintainable and testable without coupling unrelated features.
6. **Resource awareness:** Large files and expensive operations must be handled with appropriate memory and processing limits.
7. **Progressive development:** Implement and validate one meaningful milestone at a time.
8. **Evidence-based decisions:** Select libraries and processing strategies based on technical evaluation rather than popularity or assumptions.

## 1.3 Initial Product Scope

The initial product focuses on:

- Application shell and tool discovery.
- Shared file-management infrastructure.
- Shared processing and export infrastructure.
- Bulk Word/DOCX-to-PDF conversion.
- Browser-based image editing.
- Image conversion and compression.
- Basic privacy, accessibility, testing, and performance standards.

PDF expansion, advanced image tools, local workspace features, and professional platform capabilities are subsequent product phases, not automatic requirements for the initial release.

## 1.4 Out of Scope for the Initial Release

Unless explicitly approved through a requirements change, the initial release does not require:

- User accounts or authentication.
- Cloud file storage.
- Cloud synchronization.
- Server-side document processing.
- Team workspaces.
- Subscription or payment infrastructure.
- Public developer APIs.
- Microservices or distributed job infrastructure.
- Remote AI processing.
- Automatic collection of file contents or sensitive document metadata.

---

# 2. Users and Primary Workflows

## 2.1 Intended Users

The platform is intended for people who need accessible, straightforward utilities for common document and image tasks without installing desktop software or routinely uploading private files to external services.

## 2.2 Primary User Workflows

### Workflow A — Word to PDF

1. Open the Word-to-PDF tool.
2. Select or drop one or more DOCX files.
3. Review the selected files and validation results.
4. Configure supported conversion options.
5. Start conversion.
6. Monitor individual file statuses and available progress.
7. Review successful and failed conversions.
8. Download successful PDFs individually or as a ZIP archive.

### Workflow B — Image Editing

1. Open the image editor.
2. Upload an image.
3. Preview the original image.
4. Apply editing operations.
5. Undo or redo changes as needed.
6. Review the resulting image.
7. Select export settings.
8. Export and download the edited image.

### Workflow C — Image Conversion and Compression

1. Open the conversion tool.
2. Upload one or more supported images.
3. Select an output format.
4. Configure quality and dimensions where applicable.
5. Process the images.
6. Review actual output formats, dimensions, and file sizes.
7. Download successful outputs.

### Workflow D — Tool Discovery

1. Open the home page.
2. Browse categories or search for a task.
3. Review relevant tools.
4. Open the selected tool.
5. Optionally add it to favorites or access it again through recent tools.

---

# 3. Functional Requirements

Priority definitions:

- **P0 — Release critical:** Required for the initial usable release.
- **P1 — Important:** Expected in the planned product, but may follow the initial release.
- **P2 — Enhancement:** Can be implemented after core functionality is stable.

| ID  | Requirement                      | Priority | Acceptance summary                                                                         |
| --- | -------------------------------- | -------- | ------------------------------------------------------------------------------------------ |
| F1  | Bulk Word/DOCX to PDF            | P0       | Multiple DOCX files can be independently validated, converted, and downloaded.             |
| F2  | Image editor                     | P0       | Users can edit images, reverse supported operations, and export results.                   |
| F3  | Image conversion and compression | P1       | Users can convert supported formats and configure applicable compression settings.         |
| F4  | Tool registry                    | P0       | Tools are discoverable through a validated module manifest.                                |
| F5  | Search and favorites             | P2       | Users can discover tools and manage locally persisted favorites.                           |
| F6  | Theme support                    | P1       | Light, dark, and system themes work and persist locally.                                   |
| F7  | Local history                    | P2       | Users can review paginated and clear supported operation history.                          |
| F8  | Offline/PWA                      | P2       | The application shell and explicitly supported resources can work offline after caching.   |
| F9  | Shared file infrastructure       | P0       | Tools reuse common file intake, metadata, validation, and export capabilities.             |
| F10 | Processing lifecycle             | P0       | Jobs expose consistent states and honest progress, cancellation, and failure behavior.     |
| F11 | Output integrity                 | P0       | Generated files are checked before being reported as successful.                           |
| F12 | Responsive interface             | P1       | Core workflows remain usable across supported viewport sizes.                              |
| F13 | Error handling                   | P0       | Failures are understandable, actionable, and isolated where possible.                      |
| F14 | Resource management              | P0       | Temporary processing and rendering resources are cleaned up correctly.                     |
| F15 | Local URL risk indicators        | P1       | URL structure and a small official-domain list provide cautious, clearly limited warnings. |
| F16 | Image collage maker              | P1       | Multiple local images can be arranged with layout presets and exported as a collage.       |

---

# 4. Detailed Functional Requirements

## F1 — Bulk Word/DOCX to PDF

**Priority:** P0

### F1.1 Input and file selection

The tool must:

- Accept supported `.docx` files.
- Support drag-and-drop and file-picker selection.
- Allow multiple files in a single batch.
- Display selected filenames, file sizes, and individual validation states.
- Allow users to remove individual files and clear the selection.
- Prevent unsupported files from silently entering the processing queue.
- Identify empty, malformed, unreadable, and unsupported documents where technically detectable.
- Validate file content using available evidence rather than relying exclusively on filenames or extensions.
- Preserve the original uploaded files during conversion.
- No hard maximum input size is currently defined. Report browser/API resource failures clearly; do not introduce an arbitrary cap. Add a configured size limit when product requirements or measured compatibility data establish one.

Password-protected, encrypted, legacy `.doc`, and other unsupported document types must be rejected before they enter the conversion queue, with a clear explanation. Legacy `.doc` support is out of scope unless conversion is explicitly implemented and tested.

### F1.2 Conversion behavior

The tool must:

- Process files independently.
- Prevent one failed conversion from terminating unrelated conversions.
- Provide measurable per-file progress when the conversion engine exposes it.
- Use an honest indeterminate progress state when exact progress cannot be measured.
- Support cancellation when the processing implementation can genuinely stop the operation.
- Report unsupported document structures and likely rendering differences.
- Avoid claiming full Microsoft Word compatibility without sufficient verification.

### F1.3 Formatting compatibility

Define and document the supported formatting profile.

The compatibility test corpus should include representative examples of:

- Headings and paragraphs.
- Lists and nested lists.
- Tables.
- Images.
- Hyperlinks.
- Page breaks.
- Headers and footers.
- Page margins and orientation.
- Supported fonts and text styling.
- Complex layouts where practical.

The tool must identify known unsupported features and avoid silently presenting substantially altered documents as perfectly converted.

### F1.4 Conversion settings

Provide reliable defaults.

Where supported by the conversion engine, expose:

- Page size.
- Page orientation.
- Margins.
- Scaling.
- Output filename.

Do not expose settings that the underlying implementation cannot reliably honor.

### F1.5 Output and downloads

The tool must:

- Generate PDF files for supported inputs.
- Verify that generated outputs are non-empty and structurally readable using appropriate checks.
- Provide individual downloads.
- Provide a ZIP containing successful outputs from a batch.
- Handle duplicate filenames without silently overwriting files.
- Preserve a clear relationship between each input and its output.
- Report ZIP generation and download failures separately from conversion failures.

### F1.6 Completion criteria

A mixed batch containing valid, invalid, and unsupported DOCX files must:

- Process eligible files independently.
- Preserve successful outputs when other files fail.
- Display accurate per-file outcomes.
- Allow successful files to be downloaded.
- Report failures without misleading success indicators.

---

## F2 — Image Editor

**Priority:** P0

### F2.1 Image input

The editor must:

- Accept supported browser-readable image formats.
- Support file-picker upload and drag-and-drop.
- Display image previews.
- Show useful image information, including dimensions and file size.
- Handle unsupported, corrupted, and excessively large images with understandable errors.
- Explain when required Canvas preview, object-URL, or export capabilities are unavailable and prevent unusable editor actions.
- Disable image adjustments when Canvas filters are unavailable, without blocking other supported editing operations.
- Do not impose an arbitrary hard file-size cap before a product limit or representative resource measurements are available; surface browser/API resource failures.
- Preserve the original source image during editing.

### F2.2 Editing operations

The editor must support:

- Crop with freeform selection.
- Supported aspect-ratio presets.
- Resize using pixel dimensions.
- Resize using percentages.
- Optional aspect-ratio locking.
- Rotation by supported angles.
- Horizontal flip.
- Vertical flip.
- Supported filters.
- Supported image adjustments.
- Brush annotations, text, and rectangle, ellipse, and line shapes on editable overlay layers.
- Place text by clicking directly on the image and typing; select and drag placed text to move it,
  double-click placed text to edit it in place, and resize it with its on-canvas handle or keyboard
  controls.
- Select from the editor's available font families and set a text size for new or selected text.
- Layer visibility, naming, ordering, opacity, and supported blend modes.
- Duplicate editable overlay layers without changing the original layer.
- Add multiple additional local images as editable, independently visible/reorderable overlay
  layers; position and resize an added image with numeric controls.
- Select overlay objects and delete them; provide an object eraser that removes an overlay object
  when clicked.
- Common Canvas blend modes for darkening, lightening, contrast, difference, and color-component
  workflows, including Multiply, Screen, Color Dodge/Burn, Soft/Hard Light, Difference, Hue,
  Saturation, Color, and Luminosity.
- Practical adjustment controls for brightness, contrast, saturation, grayscale, sepia, hue, blur, and invert.
- Common editing-tool shortcuts and reversible committed annotation operations.
- Focused inspector panels for transform, view, layers, drawing, adjustments, and export so users can reach a setting without scrolling through unrelated controls.

Overlay edits must remain separate from the uploaded source until export. Complex selections,
masks, healing/clone tools, and proprietary project-file compatibility are not implied by these
requirements and must not be advertised unless separately implemented and verified.
AI-powered generation or selections, Neural Filters, 3D, video editing, and arbitrary script
execution are not supported by this local browser editor.
Automatic subject identification/selection is not currently supported; image-layer addition and
overlay-object selection do not imply subject-aware selection.

Potential adjustments include brightness, contrast, saturation, and other effects only when implemented and tested.

### F2.3 Editing behavior

The editor must:

- Support undo and redo for committed editing operations.
- Provide reset or revert-to-original functionality.
- Keep editing state consistent between operations.
- Avoid permanently modifying the original uploaded file.
- Prevent accidental loss of the current editing state when an operation fails.
- Define how undo history behaves when an image is replaced or a new editing session begins.

### F2.4 Canvas and preview behavior

The editor must provide, where technically supported:

- Zoom.
- Pan.
- Fit-to-screen.
- Actual-size viewing.
- High-DPI rendering.
- Transparency visualization.
- Correct image orientation.
- Accurate preview of the selected crop and transformations.
- Responsive, scrollable editor controls that keep panel navigation reachable on short and narrow viewports.

Preview scaling must not unintentionally reduce the resolution of exported images.

### F2.5 Export

The editor must:

- Export the current editing state.
- Support the output formats advertised by the interface.
- Respect selected output dimensions.
- Preserve transparency when supported by the chosen format.
- Validate the exported file's MIME type and dimensions.
- Allow filename customization.
- Clean up temporary rendering resources.

### F2.6 Completion criteria

Users can complete an editing session, reverse supported changes, restore the original image, and export an output whose dimensions, format, and appearance match the selected settings.

---

## F3 — Image Conversion and Compression

**Priority:** P1

This requirement covers image conversion and optimization workflows. It is separate from the interactive editing experience in F2, although both may reuse shared image-processing infrastructure.

### F3.1 Supported formats

Support PNG, JPEG, and WebP raster output where browser capabilities permit. Accept PNG, JPEG,
WebP, and GIF input where the browser can decode them; GIF conversion preserves only the decoded
frame. SVG output is supported as a limited-color, pixel-traced vector conversion, not as a
resolution-independent reconstruction of photographic detail.

Input format support must be documented separately from output format support.

### F3.2 Conversion behavior

Users must be able to:

- Select an output format.
- Convert supported input images.
- Adjust output dimensions where applicable.
- Configure quality for lossy formats.
- Understand when quality controls do not apply.
- Customize output filenames.
- Optionally remove a chosen solid background color with adjustable tolerance and edge softness;
  preserve the resulting transparency only in formats that support it.
- Trace raster images to SVG with a configurable maximum trace size and color palette.

### F3.3 Compression behavior

The tool must:

- Report original file size.
- Report actual output file size.
- Calculate the actual size difference.
- Avoid promising that every conversion will reduce file size.
- Explain that lossy compression may reduce image quality.
- Preserve transparency when supported.
- Explain transparency loss when converting to a format that does not support it.

### F3.4 Completion criteria

The output must have the selected supported format, valid contents, expected dimensions, and accurately reported file size.

---

## F4 — Tool Registry

**Priority:** P0

### F4.1 Tool registration

Each tool must expose a typed manifest containing the metadata required by the application. The minimum required metadata is:

- Unique tool identifier.
- Display name and description.
- Catalog icon.
- Valid category.
- Search keywords.
- Lazy-loaded tool component.

The route must be unique. It may be declared in the manifest or derived deterministically from the tool identifier; the current application derives `/tools/<id>`. Input formats, output formats, and capabilities must be included when the application displays or relies on them. Optional metadata must not be used to claim unsupported behavior.

### F4.2 Discovery and loading

The registry must:

- Discover compliant tool manifests.
- Validate unique tool identifiers.
- Validate unique routes.
- Detect missing or malformed required metadata.
- Validate optional input/output format metadata as unique file extensions or MIME types when provided.
- Support search and categorization.
- Avoid eagerly importing heavy processing libraries.
- Lazy-load tool interfaces and processing dependencies where appropriate.
- Handle unavailable or failed tools without crashing the entire application.
- Isolate invalid manifests so valid tools remain available, and surface actionable registration diagnostics.
- Contain failed tool imports and rendering with an accessible recovery path; do not promise unreliable retry behavior.

### F4.3 Dependency boundaries

- Tools may depend on shared core infrastructure.
- Tools must not depend directly on other concrete tools.
- Core infrastructure must not depend on concrete tools.
- Tool-specific processing dependencies must remain isolated.

### F4.4 Completion criteria

A developer can add a compliant tool module and manifest without modifying the application shell or unrelated existing tools.

---

## F5 — Search and Favorites

**Priority:** P2

The application must:

- Search tools by name, description, category, and keywords.
- Display useful results for matching queries.
- Provide a useful empty state when no tools match.
- Show the result count, selected filters, and a one-action way to clear active filters.
- When category or favorite filters hide tools that match the search, offer those actual matches as alternatives.
- Allow users to add and remove favorites.
- Offer a practical undo action for favorite changes.
- Persist favorites locally.
- Handle unavailable or removed tools gracefully.
- Provide keyboard-accessible search and navigation.

Intent-aware search may be introduced as an enhancement, but it must be evaluated against the actual tool catalog and must not replace predictable keyword search.

---

## F6 — Theme Support

**Priority:** P1

The application must support:

- Light theme.
- Dark theme.
- System theme preference.
- Additional selectable Midnight, Forest, and Rose palettes.
- Default new installations to the Midnight palette while keeping System selectable.
- Persistent user preference.
- Correct initial theme application to minimize visual flashing.
- Consistent styling across the shell and tool interfaces.
- Accessible contrast in all supported themes.

---

## F7 — Local History

**Priority:** P2

The application may store supported operation metadata locally.

History records should contain only information necessary to provide useful history functionality, such as:

- Operation type.
- Timestamp.
- Completion status.
- Tool identifier.
- Non-sensitive operation details where appropriate.

Requirements:

- Users can view recent operations.
- Users can navigate longer histories in pages without expanding the full list at once.
- Users can clear history.
- Original file contents are not retained by default.
- Sensitive filenames and document metadata are not stored unnecessarily.
- Any retained previews or project data must have an explicitly documented purpose and retention policy.
- The interface must explain what is stored locally.

---

## F8 — Offline/PWA

**Priority:** P2

The application must:

- Support offline loading of the application shell after required resources have been cached.
- Clearly communicate offline status.
- Identify tools or operations that require unavailable network resources.
- Notify users when a Service Worker update is waiting and apply it only after confirmation, warning if temporary work will be discarded.
- Manage cache invalidation across releases.
- Avoid caching private user files unintentionally.
- Document which tools and capabilities have been verified to work offline.

Offline shell availability must not be presented as proof that every processing operation works offline.

The video-link inspection tool validates supported URLs locally and must not send inspected URLs
to third-party metadata services. It does not retrieve remote titles or thumbnails. Opening a
validated link is a separate, explicit user action.

---

## F9 — Shared File Infrastructure

**Priority:** P0

Provide reusable infrastructure for common file operations.

Where applicable, shared functionality should include:

- File selection.
- Drag-and-drop intake.
- Multiple-file handling.
- File metadata inspection.
- File validation utilities.
- File size and format presentation.
- Preview support.
- File removal and selection management.
- Temporary resource management.
- Safe download handling.

Content signatures are preliminary type checks, not proof of complete format validity. Consumers must still use the relevant parser or browser decoder. Size limits are configurable but must not be assigned arbitrary values.

Tool-specific validation rules must remain under the ownership of the relevant tool.

Shared infrastructure must not become a large collection of unrelated tool-specific conditions.

### Completion criteria

At least the initial document and image workflows reuse the appropriate shared file-management primitives without duplicating common infrastructure.

---

## F10 — Processing Lifecycle

**Priority:** P0

Processing operations must expose consistent user-facing lifecycle semantics where applicable. A shared lifecycle vocabulary does not require a centralized coordinator or generic queue: tools may own their processing state and algorithms. Introduce shared orchestration only when actual workflows demonstrate that it reduces duplication without coupling unrelated tools.

Recommended states:

- `queued`
- `validating`
- `processing`
- `finalizing`
- `completed`
- `failed`
- `cancelled`

Requirements:

- Each job has a clear identity.
- Each file in a batch has an independent status.
- Progress is displayed when measurable.
- Indeterminate progress is used when exact progress is unavailable.
- Cancellation is exposed only when the underlying operation supports it.
- Retry is provided only when retrying is safe.
- Failed jobs must retain understandable error information.
- One job's failure must not silently discard unrelated successful results.
- Processing concurrency must respect available system resources.

Each tool must use only the lifecycle states and capabilities relevant to its operation. Shared code must not advertise cancellation, progress, or retry unless the underlying operation supports it.

Pause and resume are not mandatory. They may be introduced only for operations that can support them reliably.

### Completion criteria

Mixed-success processing tests demonstrate accurate states, independent failures, and correct handling of cancellation and retry where supported.

---

## F11 — Output Integrity

**Priority:** P0

Before an output is reported as successful, the application must perform appropriate validation.

Depending on the output type, checks may include:

- Non-empty output.
- Expected MIME type.
- Valid file signature or structural readability.
- Expected image dimensions.
- Expected page count or document structure where practical.
- Successful ZIP archive creation.
- Correct relationship between source and output.

A file must not be marked successful solely because a processing function returned a Blob.

Validation must be proportionate to the format and available browser capabilities.

---

## F12 — Responsive Interface

**Priority:** P1

The application must remain usable across:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

Requirements:

- Responsive navigation.
- Usable file-upload controls.
- Accessible tool interfaces.
- Appropriate layout adaptation.
- Readable text and controls.
- No essential functionality dependent exclusively on hover.
- Practical handling of long filenames and large file lists.

Critical workflows must be tested at representative viewport sizes.

---

## F13 — Error Handling

**Priority:** P0

The application must provide understandable errors for:

- Unsupported formats.
- Invalid files.
- Corrupted files.
- Oversized files.
- Resource exhaustion.
- Browser capability limitations.
- Processing failures.
- Cancellation.
- Export failures.
- Download failures.
- Storage failures where relevant.

Error messages should:

- Identify the affected file or operation.
- Explain what happened in understandable language.
- Provide a recovery action when one is available.
- Avoid exposing internal stack traces or sensitive data to users.
- Preserve successful results from unrelated operations.

Technical details may be recorded in development diagnostics, but file contents and sensitive metadata must not be logged.

---

## F14 — Resource Management

**Priority:** P0

The application must manage temporary resources throughout their lifecycle.

Requirements include:

- Revoke temporary object URLs when no longer needed.
- Release worker resources after completion, cancellation, or failure.
- Dispose of canvas and rendering resources where applicable.
- Avoid unnecessary copies of large files and binary buffers.
- Clean up temporary ZIP and export data.
- Prevent abandoned jobs from retaining resources indefinitely.
- Avoid memory leaks when users switch tools or leave processing screens.

Resource cleanup must not invalidate outputs that users are still downloading or viewing.

---

## F15 — Local URL Risk Indicators

**Priority:** P1

The video/link inspector must:

- Accept absolute `http://` and `https://` URLs for local inspection.
- Report matches against a small, bundled list of known company domains without implying the list is exhaustive or proving that a page is legitimate.
- Flag selected URL signals, including plain HTTP, embedded credentials, IP-address hosts, punycode, possible company-name lookalikes, known short-link hosts, unusual ports, and direct executable/app downloads.
- Identify shortened links as unresolved; do not follow redirects or claim their destination is safe.
- Keep these checks local. Do not send arbitrary URLs to a reputation or scanning service.
- State clearly that the tool does not perform antivirus scanning, live reputation checks, destination-page inspection, or file-content scanning. “No obvious warnings” must not be presented as a safety guarantee.
- Do not send inspected URLs to external reputation or metadata services. Opening a link is a separate user action.

---

## F16 — Image Collage Maker

**Priority:** P1

The image collage tool must:

- Accept multiple PNG, JPEG, and WebP files; validate file extension, reported MIME type when present, and file signature before use.
- Keep original files local and leave them unchanged.
- Provide selectable visual previews for distinct image placement presets: even grid, featured image, masonry columns, filmstrip rows, and Polaroid-style frames.
- Provide visual frame finishes for no frame, solid border, double line, rounded edge, and soft shadow. Let users customize frame color and thickness, plus corner roundness for rounded edges, with identical appearance in preview and export.
- Fill each layout tile consistently and disclose that fitting may crop image edges. Let users directly drag each image within its crop frame to reposition it and use the mouse wheel to zoom; provide keyboard panning, zoom controls, and reset. The preview and export must use the same framing.
- Let users select square, landscape, or portrait canvas proportions, or enter exact custom pixel dimensions; also let them set spacing, canvas background color, and image order.
- Validate custom dimensions as whole pixels between 100 and 5,000 per side and cap custom output at 20 megapixels, reporting invalid sizes before export.
- Show an updated preview as images or layout settings change.
- Export a PNG at a user-selected output size, verify its MIME type and signature, and report encoding or browser resource failures.
- Decode and draw images sequentially and close each temporary bitmap after use. Do not retain generated preview files or claim that unlimited image counts are safe; browser memory and canvas limits vary by device.
- Remain usable on narrow screens and support keyboard-accessible ordering controls.

---

# 5. Non-Functional Requirements

## NFR1 — Privacy

**Priority:** Critical

### Requirements

- File contents remain in the browser during normal initial-release processing.
- No automatic remote upload of user files.
- No third-party analytics collection of file contents.
- No transmission of sensitive document contents through error reporting.
- Local persistence must have a documented purpose.
- Users must be able to clear supported local history and saved project data.
- Future remote processing must explicitly disclose what is transmitted and why.
- Any existing network-dependent feature must disclose its external request and preserve useful
  local behavior when the request fails.
- Any future cloud storage must have documented access, retention, and deletion behavior.

### Verification

Perform network inspection during normal processing.

Verify that:

- Selected files are not transmitted to external services.
- No inspected URLs or selected files are sent to external processing services during inspection.
- Error reporting does not include file contents.
- Local persistence behaves according to the documented policy.

---

## NFR2 — Performance

**Priority:** High

### Initial loading

- Target First Contentful Paint (FCP) below 1.5 seconds in a documented reference environment.
- Measure Largest Contentful Paint (LCP) separately.
- Lazy-load tool pages.
- Lazy-load heavy processing dependencies.
- Avoid loading all tool engines during application startup.

### Processing

- Keep the interface responsive during expensive operations.
- Use Web Workers where they provide a meaningful benefit.
- Avoid unnecessary binary data copies.
- Apply appropriate processing concurrency limits.
- Handle large images and documents within documented resource limits.
- Clean up temporary resources.

### Verification

Performance measurements must record:

- Production build configuration.
- Browser and version.
- Device specifications.
- Network conditions.
- Cache conditions.
- Input file characteristics.
- Processing duration.
- Relevant memory observations.

Performance targets are measurable goals, not universal guarantees across all devices.

---

## NFR3 — Accessibility

**Target:** WCAG 2.1 AA

Requirements:

- Keyboard-accessible navigation and controls.
- Visible focus indicators.
- Semantic HTML.
- Accessible names and labels.
- Screen-reader-friendly status messages.
- Accessible dialogs and notifications.
- Sufficient text and interface contrast.
- Accessible validation and error messages.
- Reduced-motion support.
- Accessible upload and processing controls.
- Correct focus management when dialogs and tool screens open or close.

### Verification

Use automated accessibility testing and manual keyboard and screen-reader testing of critical workflows.

Passing automated checks alone does not establish full WCAG conformance.

---

## NFR4 — Browser Compatibility

Support the latest two stable major versions of:

- Google Chrome.
- Mozilla Firefox.
- Apple Safari.
- Microsoft Edge.

Requirements:

- Detect unsupported browser capabilities.
- Provide fallbacks where practical.
- Avoid assuming identical canvas, codec, storage, worker, and file-system API support.
- Test actual processing behavior, not only application rendering.
- Clearly communicate unsupported operations.

### Verification

Maintain a browser compatibility matrix covering the critical product workflows.

---

## NFR5 — Extensibility

Requirements:

- Tools follow the documented manifest contract.
- Core infrastructure does not depend on concrete tools.
- Tools do not import one another.
- Tool-specific dependencies remain isolated.
- Shared abstractions are introduced when reuse is demonstrated or clearly required.
- Adding a tool should not require modifying the shell or existing tools.

### Verification

Implement a sample tool using the documented registration process and verify that unrelated modules remain unchanged.

---

## NFR6 — Reliability

Requirements:

- Every file in a batch has independent status.
- Failed jobs do not silently disappear.
- Errors identify the affected file or operation.
- Cancellation behavior reflects actual processing capabilities.
- Outputs are validated before success is reported.
- Temporary resources are released.
- Failed processing does not corrupt unrelated work.
- Retrying a failed operation must not silently overwrite an existing output.

### Verification

Run mixed-success batch tests, including invalid inputs, unsupported formats, simulated processing failures, cancellation, and export failures.

---

## NFR7 — Security

Treat all user-provided files as untrusted input.

Requirements:

- Do not trust file extensions as the only validation mechanism.
- Validate file signatures and content where practical.
- Sanitize filenames before creating downloads.
- Safely handle SVG, HTML, and other active content.
- Never execute user-supplied scripts or document content.
- Avoid unsafe HTML rendering.
- Review third-party processing dependencies.
- Avoid exposing sensitive file information in logs.
- Protect archive processing against malicious or excessively large archives if introduced.
- Apply resource limits to prevent excessive memory or CPU consumption.
- Use appropriate browser security controls and a considered Content Security Policy.

Future server-side processing must additionally undergo isolation, access-control, temporary-storage, timeout, and resource-limit reviews before release.

---

## NFR8 — Maintainability

Requirements:

- Enable TypeScript strictness where practical.
- Document shared contracts.
- Keep tool-specific business logic inside its module.
- Test critical processing logic automatically.
- Avoid unnecessary circular dependencies.
- Enforce architectural boundaries where practical.
- Keep dependencies and processing libraries isolated.
- Update documentation when contracts or behavior change.
- Avoid speculative abstractions and premature infrastructure.

---

## NFR9 — Data Integrity

Requirements:

- Never modify the original uploaded file unintentionally.
- Do not silently overwrite user outputs.
- Preserve successful batch results when other files fail.
- Report output failures accurately.
- Maintain a reliable mapping between inputs, jobs, and outputs.
- Avoid marking partially generated or invalid files as completed.

---

# 6. Technical Decisions Requiring Investigation

These decisions must be resolved before implementation of the affected functionality. They must not be silently assumed by an implementation agent.

## D1 — Image Editor Rendering Strategy

**Status:** Unresolved; see D1 in [`DECISIONS.md`](DECISIONS.md).

### Options

- Fabric.js.
- Konva.
- Native Canvas API.
- Hybrid implementation.

### Evaluation criteria

- Required editing capabilities.
- Layer and object management.
- Large-image performance.
- Undo/redo architecture.
- Serialization and project persistence.
- React integration.
- Accessibility.
- Bundle size.
- Maintenance activity.
- Licensing.
- Long-term maintainability.

### Required investigation

Build a small prototype covering:

- Image loading.
- Crop.
- Resize.
- Rotation.
- Flip.
- Basic adjustments.
- Undo and redo.
- Export.

Measure performance and implementation complexity using representative images.

### Decision rule

Select the approach that meets actual product requirements with the lowest unnecessary complexity. Popularity alone is not a sufficient reason.

Document any approved approach and its trade-offs in [`DECISIONS.md`](DECISIONS.md); until then, preserve the unresolved status.

---

## D2 — DOCX-to-PDF Rendering Strategy

**Status:** Unresolved; see D2 in [`DECISIONS.md`](DECISIONS.md).

### Options

- Browser-based DOCX-to-HTML rendering and PDF generation.
- Browser rendering with a defined compatibility subset.
- Future isolated LibreOffice-based server rendering.
- Hybrid adapter architecture.

### Evaluation criteria

- Formatting accuracy.
- Tables and images.
- Headers and footers.
- Page breaks.
- Section settings.
- Font handling.
- Pagination.
- Performance.
- Privacy.
- Browser compatibility.
- Maintenance requirements.

### Important constraint

DOCX-to-HTML conversion is not equivalent to Microsoft's Word rendering engine.

Complex documents may contain formatting and layout features that browser-based conversion libraries cannot reproduce accurately.

### Required investigation

- Identify a representative DOCX compatibility test corpus.
- Prototype the browser-based conversion path.
- Test simple and complex layouts.
- Document unsupported features.
- Measure output quality and processing performance.

### Decision rule

Start with a documented browser-supported subset. Keep the conversion implementation replaceable where justified.

Do not promise complete Word fidelity without evidence.

---

## D3 — Local History Data Model

**Status:** Unresolved; see D3 in [`DECISIONS.md`](DECISIONS.md).

### Options

- Metadata only.
- Metadata with generated previews.
- Optional user-controlled local project storage.

### Evaluation criteria

- Privacy.
- Storage consumption.
- Performance.
- Recovery requirements.
- User expectations.
- Browser storage eviction.
- Data deletion.
- Retention behavior.

### Recommended starting point

Metadata only.

Introduce previews or project storage only when a demonstrated user need justifies the additional complexity and privacy implications.

---

## D4 — Shared Processing Abstraction

**Status:** To be validated during Phase 1; see D4 in [`DECISIONS.md`](DECISIONS.md).

### Options

- Simple tool-owned processing functions with shared job state.
- Shared processing coordinator with tool-owned processing implementations.
- More general adapter-based processing architecture.

### Evaluation criteria

- Actual reuse between initial tools.
- Cancellation requirements.
- Progress reporting.
- Worker integration.
- Error normalization.
- Retry behavior.
- Complexity and testability.

### Decision rule

Implement the smallest shared processing system that supports the initial document and image workflows.

Do not build a generic job engine with speculative features before real use cases justify it.

---

# 7. Cross-Feature Requirements

Every tool must satisfy the following requirements where applicable.

- [ ] Consistent file intake.
- [ ] File validation.
- [ ] Clear supported-format information.
- [ ] Understandable error messages.
- [ ] Accurate processing state.
- [ ] Honest progress reporting.
- [ ] Cancellation where supported.
- [ ] Output validation.
- [ ] Safe download behavior.
- [ ] Temporary resource cleanup.
- [ ] Responsive interface.
- [ ] Keyboard accessibility.
- [ ] Appropriate loading, empty, and success states.
- [ ] Unit tests for critical logic.
- [ ] Integration tests for relevant workflows.
- [ ] End-to-end tests for critical user journeys.
- [ ] Documented limitations.

Not every tool requires every capability. Requirements must be applied according to the operation's actual behavior rather than implemented as meaningless placeholders.

---

# 8. Testing and Verification Requirements

Testing must demonstrate actual behavior, not merely the presence of components or interfaces.

## 8.1 Unit tests

Cover:

- File validation.
- Metadata extraction.
- Filename sanitization.
- Processing state transitions.
- Error handling.
- Output validation.
- Image transformations.
- Conversion configuration.
- Registry validation.
- Storage behavior.

## 8.2 Integration tests

Cover:

- File intake and validation.
- Processing coordination.
- Worker communication.
- Cancellation behavior.
- Error propagation.
- Output generation.
- Download preparation.
- Resource cleanup.

## 8.3 End-to-end tests

Cover critical user workflows:

- DOCX single-file conversion.
- DOCX mixed-success batch conversion.
- Successful output download.
- ZIP generation.
- Image editing and export.
- Image conversion and compression.
- Tool search and navigation.
- Theme persistence.
- History clearing when implemented.
- Offline shell behavior when implemented.

## 8.4 Regression tests

Maintain representative input fixtures, including:

- Valid simple documents.
- Complex documents.
- Malformed files.
- Unsupported formats.
- Large images.
- Transparent images.
- Unusual image dimensions.
- Files with misleading extensions.
- Duplicate filenames.

## 8.5 Verification reporting

Implementation reports must distinguish:

- Implemented.
- Tested and passed.
- Tested and failed.
- Not tested.
- Partially supported.
- Known limitations.

A test must not be reported as passed if it was not actually executed.

---

# 9. Definition of Done

A requirement is complete only when all applicable conditions are met:

1. The actual functionality is implemented.
2. Its acceptance criteria are satisfied.
3. Relevant automated tests have been executed.
4. Failure cases have been tested.
5. No known critical regression is introduced.
6. Privacy implications are reviewed.
7. Security implications are reviewed.
8. Accessibility requirements are verified.
9. Supported browser behavior is tested.
10. Resource cleanup is verified where applicable.
11. Documentation is updated.
12. Known limitations are recorded.
13. The implementation status is reflected accurately in the canonical roadmap, [`docs/PHASES.md`](PHASES.md).

The following do not qualify as completion:

- A mockup.
- A placeholder.
- A non-functional button.
- A UI that only simulates processing.
- A prototype without required verification.
- An implementation whose critical failure cases are untested.

---

# 10. Requirements Governance

## 10.1 Before implementation

Before implementing a P0 requirement:

1. Read the relevant requirements and acceptance criteria.
2. Inspect the existing repository and tests.
3. Identify existing functionality that can be reused.
4. Identify dependencies and architectural implications.
5. Resolve blocking technical decisions.
6. Document risks and limitations.
7. Define the implementation and test plan.
8. Confirm the milestone scope.

Do not rewrite working functionality simply to match a preferred implementation style.

## 10.2 During implementation

- Work on one logical milestone at a time.
- Preserve existing working behavior.
- Follow documented dependency boundaries.
- Avoid implementing future phases prematurely.
- Do not introduce unnecessary dependencies.
- Keep implementation and documentation synchronized.
- Report deviations from requirements explicitly.

## 10.3 After implementation

1. Verify the actual behavior.
2. Execute the relevant test plan.
3. Record test results.
4. Review privacy, security, accessibility, and performance.
5. Document limitations and unresolved issues.
6. Update the requirement status.
7. Update the architecture and roadmap if implementation decisions change.

## 10.4 Requirements change control

When a requirement changes:

- Explain why the change is necessary.
- Identify affected requirements.
- Identify affected architecture and roadmap items.
- Review compatibility and migration implications.
- Update the relevant documentation.
- Preserve a record of important technical decisions.

---

# 11. Relationship Between Project Documents

Each project document has a distinct responsibility.

| Document                    | Responsibility                                                       | Main question                                                      |
| --------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [`AGENTS.md`](../AGENTS.md) | AI agent working rules                                               | How should implementation work be performed?                       |
| `docs/REQUIREMENTS.md`      | Product behavior and acceptance criteria                             | What must the product do?                                          |
| `docs/ARCHITECTURE.md`      | System structure, boundaries, and technical contracts                | How should the system be structured?                               |
| `docs/PHASES.md`            | Canonical roadmap, phases, priorities, dependencies, and status      | In what order should work happen, and what is its verified status? |
| `docs/DECISIONS.md`         | Approved decisions, implementation choices, and unresolved questions | What is approved, what exists, and what remains undecided?         |
| Feature specifications      | Detailed behavior of individual tools                                | How should a particular feature behave?                            |

These documents must remain consistent. `docs/PHASES.md` is the only active development roadmap. Archived roadmap material is historical context, not current scope or acceptance criteria.

A roadmap checkbox does not override the acceptance criteria in this specification. A technical implementation choice does not automatically change the product requirement.

---

# 12. Release Acceptance

The initial usable release must satisfy all P0 requirements.

Before release, verify:

- [ ] Application shell and routing work.
- [ ] Tool registration follows the agreed contract.
- [ ] Shared file infrastructure is usable.
- [ ] DOCX-to-PDF workflow works for the documented supported subset.
- [ ] Mixed-success DOCX batches are handled independently.
- [ ] Image editing workflows work as advertised.
- [ ] Image export produces valid outputs.
- [ ] Processing states and errors are accurate.
- [ ] Output validation is performed.
- [ ] Temporary resources are cleaned up.
- [ ] Privacy behavior is verified through network inspection.
- [ ] Critical workflows pass automated tests.
- [ ] Critical accessibility requirements are verified.
- [ ] Supported browser behavior is documented and tested.
- [ ] Known limitations are documented.
- [ ] Roadmap and architecture documentation reflect the delivered implementation.

P1 and P2 functionality may be delivered in later milestones without compromising the integrity of the initial release.

Deployment mechanisms such as Docker or a hosted-provider configuration are operational concerns, not additional product acceptance criteria, unless explicitly approved through a requirements change.

---

# 13. Final Product Priority

When trade-offs are necessary, use this order:

1. **Data integrity:** Never silently corrupt, overwrite, or misrepresent user files.
2. **Privacy and security:** Protect user data and treat uploaded content as untrusted.
3. **Reliability:** Ensure operations, errors, and outputs behave predictably.
4. **Usability and accessibility:** Make workflows understandable and usable.
5. **Performance:** Keep the application responsive and resource-conscious.
6. **Maintainability:** Preserve clear architecture and manageable complexity.
7. **Feature breadth:** Add more tools only when existing functionality is dependable.

**Final principle:** Ultimate Web Tools should grow through independently maintainable, thoroughly tested tools built on a small and reliable shared foundation. Product quality, user trust, and verified functionality take precedence over the number of available features.
