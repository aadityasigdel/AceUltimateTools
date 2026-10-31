# Archived: Product Roadmap — Document & Image Utility Platform

> **Historical, superseded, and non-authoritative.** This roadmap was archived during documentation reconciliation on 2026-10-30. Do not use its phases, checkboxes, or release criteria to plan work. The canonical roadmap is [`../PHASES.md`](../PHASES.md); product acceptance criteria are in [`../REQUIREMENTS.md`](../REQUIREMENTS.md).

**Architecture:** React + Vite + TypeScript  
**Processing strategy:** Local-first, browser-based processing with optional future backend support  
**Roadmap status:** Living document  
**Rule:** Roadmap items are hypotheses, not commitments. Every feature must have acceptance criteria before implementation.

---

# 1. Current Platform Status

## Completed

- [x] Tool search.
- [x] Category filters.
- [x] Favorites.
- [x] Recently used tools.
- [x] Theme persistence.
- [x] Local history management controls.
- [x] PWA/offline support for the application shell and bundled tools.

## In progress / remaining

- [ ] Finish shell navigation and tool cards.
- [ ] Implement shared FileDropzone.
- [ ] Implement shared Button, Card, and Toast components.
- [ ] Implement application-level error boundary.
- [ ] Expand unit and Playwright test coverage.
- [ ] Publish Docker and Vercel deployment paths.

---

# 2. Near Term — Core Product Release

**Goal:** Deliver a polished, functional first release with two working flagship tools.

## Phase 1 — Application Shell and Design System

### Features
- [ ] Finish responsive application navigation.
- [ ] Finalize tool cards and tool discovery layouts.
- [ ] Implement shared FileDropzone.
- [ ] Implement reusable Button.
- [ ] Implement reusable Card.
- [ ] Implement Toast and notification infrastructure.
- [ ] Implement application-level error boundary.
- [ ] Add loading, empty, success, and failure states.
- [ ] Establish consistent tool-page layouts.
- [ ] Add keyboard accessibility and responsive behavior.

### Acceptance criteria
- All navigation routes work correctly.
- Every registered tool has a consistent card and page layout.
- Shared components are reused instead of duplicated.
- FileDropzone supports click-to-upload, drag-and-drop, multiple files, and validation feedback.
- Error boundaries prevent an individual tool failure from crashing the entire application.
- All shared components work on desktop and mobile.
- Loading, empty, success, and error states are implemented rather than represented by blank screens.

## Phase 2 — Shared File and Processing Infrastructure

### Features
- [ ] Build centralized file validation.
- [ ] Add file metadata inspection.
- [ ] Add file preview infrastructure.
- [ ] Implement processing job lifecycle.
- [ ] Implement reusable job queue.
- [ ] Add progress reporting.
- [ ] Add cancellation support.
- [ ] Add standardized processing errors.
- [ ] Implement download and export utilities.
- [ ] Add safe object URL and temporary resource cleanup.
- [ ] Introduce Web Worker infrastructure where required.

### Acceptance criteria
- Multiple tools can use the same file intake and export infrastructure.
- Invalid files are rejected with understandable messages.
- Job states are standardized: queued, validating, processing, completed, failed, and cancelled.
- Progress is real or explicitly indeterminate; fabricated progress is prohibited.
- Users can cancel supported operations.
- Failed jobs do not corrupt other jobs.
- Temporary resources are released after processing.
- Main-thread UI remains responsive during supported heavy operations.

## Phase 3 — Word to PDF MVP

### Features
- [ ] DOCX upload and validation.
- [ ] File information and compatibility inspection.
- [ ] DOCX-to-PDF browser conversion for a defined supported subset.
- [ ] Conversion settings.
- [ ] PDF preview.
- [ ] Download generated PDF.
- [ ] Multiple-file conversion.
- [ ] Individual file failure handling.
- [ ] ZIP download for batch output.

### Acceptance criteria
- Valid supported DOCX files can be converted into readable PDFs.
- Unsupported or damaged documents produce meaningful errors.
- Batch conversion does not stop because one file fails.
- Output PDFs can be opened by standard PDF readers.
- Document content, page dimensions, and supported formatting are checked against a test corpus.
- Conversion limitations are disclosed honestly.
- Complex Word layouts are not advertised as perfectly preserved.
- Large files do not silently freeze the interface.

## Phase 4 — Image Editor MVP

### Features
- [ ] Image upload and preview.
- [ ] Canvas rendering.
- [ ] Crop.
- [ ] Resize.
- [ ] Rotate and flip.
- [ ] Basic image adjustments.
- [ ] Format conversion.
- [ ] Image compression.
- [ ] Undo and redo.
- [ ] Export and download.

### Acceptance criteria
- Supported images render correctly.
- Editing operations produce correct visual results.
- Original uploaded image data remains recoverable during editing.
- Undo and redo restore previous editing states correctly.
- Exported dimensions, format, and quality match selected settings within supported limits.
- Unsupported image formats produce clear errors.
- Large image processing does not unnecessarily block the main thread.

## Phase 5 — First Release Quality Gate

### Features
- [ ] Expand unit tests.
- [ ] Expand Playwright E2E coverage.
- [ ] Add critical-path regression tests.
- [ ] Test supported browser environments.
- [ ] Add accessibility checks.
- [ ] Test PWA installation and offline behavior.
- [ ] Add Docker deployment path.
- [ ] Add Vercel deployment path.
- [ ] Document build and deployment procedures.

### Acceptance criteria
- Critical application workflows pass automated tests.
- Both flagship tools pass end-to-end tests.
- No known critical or high-severity release-blocking bugs remain.
- Production build succeeds.
- Docker deployment can build and run the application.
- Vercel deployment works with documented configuration.
- Offline shell behavior works as intended.
- Bundled offline features do not falsely imply that every operation works offline.

**Release milestone: Version 1.0 — Core Utility Platform**

---

# 3. Next — Expand the Tool Ecosystem

**Goal:** Increase the number of useful tools while reusing the existing platform infrastructure.

## Phase 6 — PDF Toolkit

### Priority A: Essential PDF operations
- [ ] PDF merge.
- [ ] PDF split.
- [ ] PDF page extraction.
- [ ] PDF page deletion.
- [ ] PDF page reordering.
- [ ] PDF rotation.
- [ ] PDF compression.

### Priority B: Additional PDF capabilities
- [ ] PDF watermark.
- [ ] PDF page numbering.
- [ ] PDF image extraction.
- [ ] PDF to image conversion.
- [ ] Image to PDF conversion.
- [ ] PDF metadata inspection.
- [ ] PDF password protection, where technically supported.
- [ ] PDF annotations.

### Acceptance criteria
- Original files remain unchanged.
- Page ordering is preserved correctly.
- Output files are validated after processing.
- Invalid or encrypted PDFs are handled safely.
- Compression reports actual output size and does not promise a guaranteed reduction.
- Password and encryption limitations are communicated accurately.
- Sensitive operations such as redaction must remove underlying content, not merely place a visual overlay over it.

## Phase 7 — Lightweight Utility Tools

### Document and developer utilities
- [ ] Markdown editor.
- [ ] JSON formatter and validator.
- [ ] Base64 encoder and decoder.
- [ ] Hash generator.
- [ ] QR code generator.

### General utilities
- [ ] Color picker.
- [ ] Unit converter.
- [ ] Image color extractor.
- [ ] Text comparison tool.
- [ ] Word and character counter.

### Acceptance criteria
- Each utility has a dedicated route and clear interface.
- Inputs are validated.
- Invalid input produces understandable errors.
- Results can be copied or downloaded where appropriate.
- Tools work without unnecessary server requests.
- Utilities are registered through the shared tool registry.

## Phase 8 — Advanced Image Utilities

### Features
- [ ] Bulk image conversion.
- [ ] Bulk resizing.
- [ ] Advanced compression settings.
- [ ] Image format comparison.
- [ ] Image metadata inspection.
- [ ] Image presets.
- [ ] Background removal feasibility prototype.
- [ ] Image enhancement feasibility prototype.

### Acceptance criteria
- Batch processing supports independent job status.
- Output files have correct names and extensions.
- Processing does not silently discard failed files.
- Advanced operations disclose browser, memory, and format limitations.
- Expensive AI-based processing is evaluated separately before implementation.

**Release milestone: Version 2.0 — Expanded Utility Ecosystem**

---

# 4. Later — Product Differentiation and Expansion

**Goal:** Turn the application into a complete file productivity workspace.

## Phase 9 — Workspace and Project Management

- [ ] Saved image editing projects.
- [ ] Project recovery and autosave.
- [ ] Persistent recent processing history.
- [ ] Reopen previous projects.
- [ ] Export settings presets.
- [ ] Reusable processing workflows.
- [ ] Local storage management.
- [ ] Import and export project files.

### Acceptance criteria
- Projects can be saved and reopened without losing supported editing state.
- Storage failures are handled gracefully.
- Users can delete local projects and associated data.
- Storage usage is visible and manageable.
- Recovery does not rely on temporary object URLs.

## Phase 10 — Workflow Automation

- [ ] Chain multiple processing operations.
- [ ] Create reusable workflows.
- [ ] Batch processing pipelines.
- [ ] Workflow presets.
- [ ] Workflow progress and error reporting.

### Example workflow
DOCX → PDF → Compress PDF → Download ZIP

### Acceptance criteria
- Each workflow step has a defined input and output contract.
- Failed steps do not silently pass invalid data to subsequent steps.
- Users can inspect workflow progress.
- Supported workflows can be repeated consistently.

## Phase 11 — Optional Backend Expansion

Only introduce a backend when actual product requirements justify it.

### Potential capabilities
- [ ] Node.js + TypeScript API.
- [ ] Complex DOCX rendering using an isolated LibreOffice worker.
- [ ] Server-side OCR.
- [ ] Large-file processing.
- [ ] Optional cloud storage.
- [ ] User accounts and authentication.
- [ ] Cloud project synchronization.
- [ ] API access.
- [ ] Usage limits and subscriptions.

### Acceptance criteria
- Existing browser-only tools continue working.
- Server processing uses explicit adapters.
- Files have defined retention and deletion policies.
- Uploads are protected by validation and size limits.
- Authentication and authorization are enforced where required.
- Backend processing is monitored and isolated appropriately.

**Release milestone: Version 3.0 — Productivity Workspace**

---

# 5. Ongoing — Quality, Security, and Reliability

These are continuous engineering responsibilities, not optional future phases.

## Quality
- [ ] Maintain unit test coverage for critical processing logic.
- [ ] Maintain Playwright coverage for important user journeys.
- [ ] Add regression fixtures for documents and images.
- [ ] Test malformed and unsupported files.
- [ ] Test cancellation and failure recovery.
- [ ] Monitor production build size.

## Performance
- [ ] Lazy-load tool routes.
- [ ] Split large processing libraries into separate chunks.
- [ ] Use Web Workers for expensive tasks.
- [ ] Avoid unnecessary image and document copies.
- [ ] Manage object URLs and memory cleanup.
- [ ] Benchmark large-file behavior.

## Security and privacy
- [ ] Validate uploaded files independently of filename extensions.
- [ ] Treat uploaded files as untrusted input.
- [ ] Avoid unnecessary external uploads.
- [ ] Keep dependencies updated.
- [ ] Audit third-party processing libraries.
- [ ] Review PDF and document parsing risks.
- [ ] Document local versus remote processing clearly.

## Accessibility and UX
- [ ] Keyboard navigation.
- [ ] Screen-reader support.
- [ ] Responsive layouts.
- [ ] Clear progress and error states.
- [ ] Consistent empty states.
- [ ] User-friendly tool descriptions.

## Documentation
- [ ] Maintain architecture documentation.
- [ ] Maintain tool registry documentation.
- [ ] Document processing limitations.
- [ ] Document setup and deployment.
- [ ] Maintain decisions and trade-offs.
- [ ] Update documentation after each completed milestone.

---

# 6. Feature Prioritization Rules

Roadmap items must be evaluated before implementation.

Evaluate each proposed feature using:

1. User value.
2. Reusability of existing infrastructure.
3. Implementation complexity.
4. Technical risk.
5. Performance and browser compatibility.
6. Maintenance cost.
7. Privacy and security implications.

Classify each proposal as:

- **P0 — Critical:** Blocks the core product or release.
- **P1 — High:** Important functionality with strong user value.
- **P2 — Medium:** Useful enhancement.
- **P3 — Experimental:** Requires a prototype or feasibility study.

A feature must not be marked complete just because its interface exists.

---

# 7. Definition of Done

A roadmap item is complete only when:

- [ ] Acceptance criteria are satisfied.
- [ ] Actual functionality works in the browser.
- [ ] Relevant automated tests pass.
- [ ] Failure cases have been tested.
- [ ] No known critical regression is introduced.
- [ ] Responsive behavior has been checked.
- [ ] Accessibility requirements have been considered.
- [ ] Documentation is updated.
- [ ] Known limitations are recorded.
- [ ] Completion is verified against the actual implementation.

**Important:** A prototype, mockup, placeholder, or partially working feature must never be marked complete.

---

# 8. Roadmap Governance

This roadmap is a planning document, not permission to implement every item.

Before each milestone:

1. Inspect the current repository.
2. Review completed roadmap items.
3. Identify existing reusable functionality.
4. Write a feature specification.
5. Define acceptance criteria.
6. Identify technical risks.
7. Approve the scope before implementation.

After each milestone:

1. Verify implementation.
2. Run tests.
3. Record results.
4. Update documentation.
5. Update roadmap status.
6. Record deferred work and technical debt.

Never silently expand a milestone's scope.

The roadmap should evolve as the product, technical evidence, and user needs evolve.