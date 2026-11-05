# Architecture Decision Records

This document records approved constraints, implementation choices, and unresolved technical questions. A choice found in the code is not automatically an approved architecture decision.

Use these status values:

- `PROPOSED`: recorded for evaluation; no approach is approved.
- `APPROVED`: an explicit decision or architectural constraint has been accepted.
- `SUPERSEDED`: replaced by a later decision.
- `DEFERRED`: intentionally postponed; not an active commitment.

Product requirements remain in [`REQUIREMENTS.md`](REQUIREMENTS.md); architecture boundaries are in [`ARCHITECTURE.md`](ARCHITECTURE.md); delivery sequence and evidence-based status are in [`PHASES.md`](PHASES.md).

## D0 — Local-First Initial Release

**Status:** APPROVED

### Context

The product requirements and architecture define a browser-first initial release with no required backend and no automatic upload of user files.

### Options considered

- Process supported files locally in the browser.
- Require a remote processing service for initial workflows.

### Decision

The initial release processes files locally by default and does not automatically upload user files. Any later remote processing requires an explicit product decision, disclosure, and appropriate security and retention requirements.

### Rationale

This is the documented product and architecture constraint in [`REQUIREMENTS.md`](REQUIREMENTS.md) and [`ARCHITECTURE.md`](ARCHITECTURE.md), not an inference from the current code alone.

### Consequences

- Browser APIs and local processing libraries are preferred when they satisfy verified requirements.
- Third-party requests involving user-provided URLs or metadata are separate from file processing and must not be described as local without verification.
- Offline shell availability does not imply that every tool operation works offline.

## D1 — Image Rendering Strategy

**Status:** PROPOSED

### Context

[`REQUIREMENTS.md`](REQUIREMENTS.md) identifies the image rendering strategy as unresolved. The current implementation in `src/tools/image-editor/ImageEditorTool.tsx` uses the native Canvas API for preview and export rendering.

The current feature expansion adds structured overlay-layer data and annotation tools to that
implementation. This is an incremental implementation on the existing renderer, not a comparative
evaluation or approval of the long-term rendering strategy.

### Options considered

- Fabric.js.
- Konva.
- Native Canvas API.
- A hybrid implementation.

### Decision

No rendering strategy is approved. Native Canvas is the existing implementation choice only.

### Rationale

The repository does not yet contain the comparative prototype, representative large-image measurements, accessibility evaluation, or other evidence required by the documented decision criteria.

### Consequences

- Do not describe Canvas as the selected long-term architecture.
- Evaluate the current implementation against crop, resize, transforms, history, export, accessibility, memory, and bundle requirements before committing to a strategy.
- Do not replace the implementation solely to conform to an unverified preference.

## D2 — DOCX-to-PDF Rendering Strategy

**Status:** PROPOSED

### Context

[`REQUIREMENTS.md`](REQUIREMENTS.md) identifies rendering strategy and fidelity as unresolved. The current browser implementation uses Mammoth to convert DOCX content to HTML and html2pdf.js to generate a PDF from browser-rendered output (`src/utils/wordToPdf.ts`).

This path is not Microsoft's Word rendering engine. A minimal generated DOCX test demonstrates a basic conversion path, not fidelity for complex formatting or compatibility with Word generally.

A generated, feature-focused DOCX fixture now exercises Mammoth conversion and the browser PDF path for headings, paragraphs, bold and italic runs, a flat bulleted list, a simple table, and a hyperlink. This fixture proves those structures pass through the current implementation; it is not a representative compatibility corpus or a comparison against Word output.

### Options considered

- Browser-based DOCX-to-HTML conversion and PDF generation.
- A documented browser-supported formatting subset.
- A future isolated LibreOffice-based server renderer.
- A hybrid adapter if multiple execution environments become necessary.

### Decision

No rendering strategy or compatibility profile is approved. Mammoth plus html2pdf.js is the current implementation choice only.

### Rationale

The repository does not yet provide the representative compatibility corpus and fidelity evidence required by the product requirements. The known distinction between browser HTML rendering and Word rendering precludes a Word-equivalence claim.

### Consequences

- The tool currently discloses the generated-fixture-tested subset (basic text styling, headings, lists, tables, and hyperlinks) without claiming general compatibility.
- Embedded images, nested lists, headers/footers, page setup, custom fonts, complex layouts, and fidelity against Word remain unverified. The current output uses fixed Letter portrait pages with 0.5-inch margins; document page setup is not applied. Mammoth does not preserve explicit Word page-break runs in the tested generated input.
- Limit user-facing claims to behavior demonstrated by the current generated fixture; do not treat this as an approved compatibility profile.
- Evaluate pagination, tables, images, headers/footers, page settings, fonts, browser differences, output integrity, and processing costs before approving an approach.
- The tool rejects legacy `.doc` inputs before queueing.

## D3 — Local History Storage

**Status:** PROPOSED

### Context

The requirements recommend metadata-only history as a starting point, while leaving the long-term history model unresolved. The current implementation stores up to 50 history metadata entries in `localStorage` (`src/utils/history.ts`); it does not persist original files.

### Options considered

- Metadata-only history.
- Metadata with generated previews.
- Optional user-controlled local project storage.

### Decision

Metadata-only is the documented recommended starting point. The current `localStorage` choice is an implementation fact, not an approved long-term storage decision.

### Rationale

The requirements identify privacy, storage consumption, recovery, eviction, retention, and deletion as evaluation criteria. No additional evidence is recorded here to approve previews, project data, or a permanent storage model.

### Consequences

- Do not persist original files or previews by default.
- Keep stored metadata minimal and allow users to clear supported history.
- Evaluate storage and retention changes before adding project persistence.

## D4 — Shared Processing Architecture

**Status:** APPROVED

### Context

The current tools have tool-specific processing behavior. Word-to-PDF owns a sequential per-file queue and status state; the image editor owns its editing and history state. No complete shared processing coordinator exists.

### Options considered

- Keep processing functions and state tool-owned.
- Share only neutral lifecycle or resource primitives when actual workflows reuse them.
- Introduce a centralized coordinator, generic queue, and adapter framework.

### Decision

The approved architectural constraint is to introduce only the minimum shared abstraction justified by demonstrated workflow reuse. A generic coordinator, queue, or adapter framework is not a baseline requirement. The specific shared lifecycle implementation remains unresolved.

### Rationale

The product requirements and architecture call for reusable infrastructure without tool-specific coupling or speculative frameworks. The current workflows do not establish that a complete shared coordinator is necessary.

### Consequences

- Keep algorithms and feature-specific state inside their owning tools.
- Use consistent user-facing lifecycle semantics where applicable.
- Add shared orchestration only when evidence shows that it reduces duplication and can remain tool-neutral.
- Do not treat the absence of a generic job engine as a defect by itself.

## D5 — Third-Party Video Metadata Requests

**Status:** APPROVED

### Context

The video-link inspector previously sent supported YouTube URLs to YouTube's oEmbed endpoint and
loaded remote thumbnails. This disclosed metadata request was inconsistent with a fully local URL
inspection workflow.

### Options considered

- Remove third-party metadata and thumbnail requests.
- Keep them with clear disclosure and an explicit user action.
- Keep them as a default behavior with updated privacy copy and compatible deployment policy.

### Decision

Remove third-party metadata and thumbnail requests. URL inspection must not send submitted URLs to
metadata services. The tool shows a generic validated-link result and opens the destination only
after a separate user action.

### Rationale

Keeping inspection local avoids sending user-provided URLs to a third party, preserves offline
inspection, and removes reliance on deployment CSP exceptions.

### Consequences

- YouTube title, author, and thumbnail metadata are no longer shown.
- Do not add external metadata lookup or thumbnail requests without a new explicit privacy decision.

## D6 — Initial Tool File-Size Limits

**Status:** DEFERRED for input byte and image-pixel limits

### Context

The product requirements define no maximum input bytes or image pixel count. Initial measurements used generated files because the repository contains no licensed, representative DOCX or photo corpus.

### Options considered

- Set per-tool byte or pixel caps from product requirements or broad compatibility evidence.
- Defer input caps while handling demonstrated renderer constraints separately.

### Decision

Do not configure a hard input-byte cap for DOCX or images, or an image pixel-count cap. Shared validation still accepts a caller-provided maximum, but neither tool supplies one.

The DOCX converter does reject documents whose projected 1.5x render height exceeds 32,767 canvas pixels. This narrow render-dimension guard was added after the tested browser produced blank page images for a longer document while returning a PDF-shaped success. It is not an input-byte limit or a claim that the same threshold is optimal in every browser.

### Test environment

Resource probes used Windows 11 Pro build 26300 on an AMD Ryzen 7 4800H machine with 16 logical processors and 15.37 GiB RAM; approximately 3.6 GiB was free at the original host-memory snapshot. A later snapshot before the 2026-10-31 cross-engine probe showed approximately 5.18 GiB free. Playwright 1.64.0 ran headless Chrome 156.0.8078.74 and Edge 156.0.4314.50 at 1440x900 in the original probes. `navigator.deviceMemory` reported 16 GiB. Those original runs were Chromium-based and did not compare independent browser engines.

Browser heap readings were partial and inconsistent (one 12 MP workflow reported approximately 119 MiB); they are not process-memory measurements. The available-memory figure is a system snapshot, not per-test attribution. No reliable per-operation memory delta was available.

### DOCX results

- Generated short text fixture, approximately 5.8 KB: one page, about 0.67 seconds, approximately 822 KB PDF. It converted successfully.
- Generated 1,000-marker text fixture: 12 PDF pages and an 18,018-pixel render canvas. In Chromium E2E, assertions sampled non-white content on the first, second, and eleventh page slices and found distinct page content. The conversion test passed; a separate duration was not recorded.
- Generated 1,500-marker text fixture: 17 page slices and a 26,995-pixel render canvas in a focused Chrome probe. Sampled page slices contained non-white pixels and differed from one another.
- Generated long text fixture, approximately 244 KB: the pre-guard run produced a 59-page, approximately 33 KB PDF in about 7.4 seconds, but page-image sampling showed the output pages were blank/repeated. This was a false-success defect, not successful conversion evidence.
- The long fixture's projected render height exceeds 32,767 pixels. The converter now rejects it before calling html2canvas, shows an actionable error, offers no download, and cleans up the temporary preview. The guard and retry/failure behavior are covered by unit and E2E tests.
- All DOCX fixtures were generated text-only packages. Documents with embedded images, complex formatting, and an independent representative corpus were not tested. Page-content checks establish that sampled raster slices differ; they do not establish Word-equivalent fidelity.

### Image Editor results

- Generated 1 MP PNG, 1024x768, approximately 2.60 MB: load 0.88-0.89 seconds; JPEG/PNG export 0.33-0.34 seconds; heartbeat delay 0.52-0.56 seconds.
- Generated 12 MP JPEG, 4000x3000, approximately 6.78 MB: load 2.09-2.36 seconds; export about 1.11 seconds; load heartbeat delay 1.47-1.68 seconds.
- Generated 24 MP WebP, 6000x4000, approximately 11.24 MB: load 4.76-4.88 seconds; export 10.2-10.4 seconds; heartbeat delay 2.0-2.4 seconds; output approximately 12.1 MB. The editor preview canvas was smaller than the source, while export processed the full crop dimensions.
- These image timings were observed in both installed Chromium browsers. A supported GIF load and preview-URL replacement cleanup were also exercised in E2E. No unsupported format was used as evidence of supported resource behavior.
- An injected export failure produced an error rather than a success state; canvas cleanup and retry were exercised.

### Repeated resource-lifecycle checks

- On 2026-10-31, Playwright 1.64.0 ran three sequential generated-fixture DOCX conversions and three tiny generated PNG edit/export cycles in headless Chromium 156.0.8078.4, Firefox 157.0, and Playwright WebKit 27.2.
- All six per-engine workflows passed. Generated PDFs had a `%PDF-` signature; the temporary DOCX preview/render elements were absent after each conversion; export canvases were reset to zero dimensions; image object URLs returned to baseline after replacement.
- The full 105-test E2E suite, including a sequential 12/24 MP probe, ran with one worker to avoid concurrent browser resource pressure. At a 1280x720 viewport, each generated 4000x3000 patterned-gradient JPEG and 6000x4000 WebP was exported to PNG and passed the output-signature check. Chromium 156.0.8078.4: 12 MP, 311,321-byte input, 319 ms load, 907 ms export, 1,735,159-byte output, 432 ms maximum heartbeat delay; 24 MP, 148,692-byte input, 398 ms load, 1,397 ms export, 1,899,985-byte output, 836 ms maximum heartbeat delay. Firefox 157.0: 12 MP, 447,740-byte input, 301 ms load, 577 ms export, 2,942,357-byte output, 150 ms maximum heartbeat delay; 24 MP, 164,132-byte input, 404 ms load, 820 ms export, 3,219,016-byte output, 355 ms maximum heartbeat delay. Playwright WebKit 27.2: 12 MP, 336,289-byte input, 192 ms load, 2,153 ms export, 1,610,672-byte output, 1,492 ms maximum heartbeat delay; 24 MP, 163,580-byte input, 179 ms load, 2,937 ms export, 1,159,557-byte output, 2,044 ms maximum heartbeat delay.
- The probe's heartbeat ran from file selection through export/download handling. Its maximum interval is an event-loop responsiveness observation, not an isolated export latency or a process-memory measurement. The synthetic gradient is not a representative photograph, and its compressed byte size should not be used to set a file-size limit. `navigator.deviceMemory` was available only in Chromium (16 GiB); Firefox and Playwright WebKit did not expose it.
- The synthetic 24 MP source compresses to under 165 KB because it contains only a gradient and repeated translucent rectangles. It exercises decoded dimensions and canvas export, not realistic photo file sizes, entropy, or decoder pressure; these measurements do not displace the earlier 24 MP WebP real-size probe recorded above.
- All 105 tests passed across the three configured Playwright engines on 2026-10-31.
- These checks do not establish repeated large-file stability, process-memory accumulation, native Safari, or representative document/photo behavior. No per-operation memory measurements were taken.

### Recommendation and remaining evidence

- Keep DOCX/image input-byte limits and image pixel-count limits deferred. These generated-fixture results on one desktop are not a safe basis for universal caps.
- Retain the DOCX 32,767-pixel render-height rejection as a correctness safeguard for the current single-canvas implementation. It is a hard rejection after DOCX parsing, not an input-size setting. A 26,995-pixel render succeeded and a 94,000-pixel-class render failed blank before the guard; the exact boundary was not exhaustively calibrated.
- The guard runs after DOCX reading and Mammoth parsing; it does not cap memory or latency in those earlier stages.
- Do not add a hard image size/pixel limit from these runs. The 24 MP Chromium export's roughly 10-second duration and multi-second heartbeat delay, plus the 12 MP Playwright WebKit heartbeat delay observed in this probe, support a future responsiveness/optimization investigation, but not a device-independent rejection threshold.
- Word-to-PDF dependencies are split into separately loaded build chunks to keep each generated chunk below the configured size warning threshold.
- Test lower-memory hardware, representative licensed DOCX/image corpora, mixed-content documents, repeated large-file runs, and near-boundary canvas heights before closing the resource criterion. The full automated E2E suite ran in Chromium, Firefox, and Playwright WebKit; native Safari and representative resource/fidelity behavior remain unverified.

## D7 — User-Confirmed Service Worker Updates

**Status:** IMPLEMENTED

### Context

The service worker previously called `skipWaiting()` during installation, allowing an update to
replace a running application without warning. An update can reload the page and discard temporary
tool state.

### Decision

Keep updates waiting until the user confirms. Explain that applying the update reloads the app and
may discard temporary work. On confirmation, activate the waiting worker and reload after it takes
control. Initial installation does not show an update prompt.

### Consequences

- Users can defer updates while working.
- The app must keep a usable current version while an update waits.
- Applying an update is a reload, not a background state-preserving migration.
- Browser behavior and update-failure recovery remain subject to browser verification.

## D8 — Local URL Risk Indicators

**Status:** APPROVED

### Context

The video-link tool needs useful scam-awareness signals without sending arbitrary user-provided
URLs to a third-party scanner or implying antivirus capability.

### Decision

URL inspection uses local structural heuristics and a small bundled official-domain list only.
Short-link redirects are not followed. The interface must distinguish a known-domain match from
verification of page content, and must disclose that it does not scan for malware or query live
reputation data.

### Rationale

This satisfies the requested basic link checks while preserving the product's local-first privacy
model and avoiding unsupported safety guarantees.

### Consequences

- Arbitrary inspected URLs are not transmitted to external services.
- URL inspection remains local under D5; adding external reputation or redirect-resolution services
  requires an explicit privacy and architecture decision.
- The bundled list is intentionally incomplete and needs maintenance if the product later promises
  broader official-domain coverage.
