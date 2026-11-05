# Architecture — Document & Image Utility Platform

**Architecture style:** Modular client-side application with independently owned tools  
**Frontend:** React + Vite + TypeScript  
**Processing model:** Local-first, browser-native processing  
**Backend:** Not required for the initial release  
**Architecture principle:** Shared infrastructure, independent tools, explicit contracts, minimal coupling.

Document responsibilities and current phase status are defined in [`REQUIREMENTS.md`](REQUIREMENTS.md), [`DECISIONS.md`](DECISIONS.md), and the canonical roadmap [`PHASES.md`](PHASES.md). This document describes architecture and boundaries; it is not a phase-status report.

---

# 1. Architectural Vision

The application is a client-side productivity platform composed of a shared application shell, reusable core infrastructure, and independently owned tools.

The application shell manages the overall experience. The core provides reusable technical capabilities. Individual tools own their user interfaces, business logic, processing pipelines, and feature-specific behavior.

The architecture must allow new tools to be added without modifying unrelated tools or duplicating existing infrastructure.

## High-level architecture

```text
Browser
│
└── Application
    │
    ├── App Shell
    │   ├── Router
    │   ├── Navigation
    │   ├── Tool Discovery
    │   ├── Tool Registry
    │   ├── Theme
    │   ├── Global State
    │   ├── Shared UI
    │   └── Global Error Handling
    │
    ├── Shared Core
    │   ├── File Infrastructure
    │   ├── Processing Infrastructure
    │   ├── Export and Downloads
    │   ├── Notifications
    │   ├── Storage
    │   ├── Error Handling
    │   └── Browser Capabilities
    │
    └── Lazy-loaded Tools
        ├── Word → PDF
        ├── Image Editor
        ├── PDF Toolkit
        └── Future Tools
```

## Architectural ownership

| Layer                   | Responsibility                                                     |
| ----------------------- | ------------------------------------------------------------------ |
| App Shell               | Application navigation, routing, discovery, global experience      |
| Shared Core             | Reusable infrastructure and browser integrations                   |
| Individual Tools        | Tool-specific UI, validation, configuration, and processing        |
| Browser Platform        | File APIs, Canvas, Workers, IndexedDB, downloads                   |
| Optional Future Backend | Capabilities that cannot reasonably or reliably run in the browser |

---

# 2. Application Shell

The application shell is responsible for coordinating the platform, not implementing individual tools.

## Responsibilities

- Application initialization.
- Route management.
- Navigation and layouts.
- Tool discovery and registration.
- Search and category filtering.
- Favorites and recently used tools.
- Theme management.
- Shared UI components.
- Global offline and connectivity status.
- Shared confirmation and notification primitives.
- Generic navigation protection for unsaved work.
- Global error boundaries.
- Application-level settings.
- PWA and offline shell behavior.

## Restrictions

The shell must not:

- Import tool-specific processing libraries unnecessarily.
- Contain document or image conversion logic.
- Know the internal implementation of individual tools.
- Implement tool-specific validation.
- Maintain tool-specific editing state.
- Depend on individual tool components for ordinary application functionality.

The shell should communicate with tools through defined interfaces. Tools may report a generic
unsaved-work boolean to the shell so the shell can guard navigation; the shell must not retain
tool-specific content or editing state. Tool notifications remain scoped to the tool that creates
them, using the shared accessible notification component.

---

# 3. Tool Architecture

Every tool is an independently owned feature module.

Each tool owns:

- Its user interface.
- Its configuration and defaults.
- Its input validation.
- Its processing logic.
- Its processing adapters.
- Its tool-specific state.
- Its feature-specific error handling.
- Its tests and test fixtures.
- Its documentation and limitations.

Tools may use shared core infrastructure, but they must not depend on another tool's internal implementation.

## Recommended structure

```text
src/
├── app/
│   ├── App.tsx
│   ├── main.tsx
│   ├── router/
│   ├── providers/
│   ├── layouts/
│   └── config/
│
├── core/
│   ├── tools/
│   │   ├── registry/
│   │   ├── contracts/
│   │   └── discovery/
│   │
│   ├── files/
│   ├── processing/
│   ├── export/
│   ├── storage/
│   ├── notifications/
│   ├── errors/
│   └── capabilities/
│
├── components/
│   ├── ui/
│   ├── navigation/
│   ├── file-upload/
│   ├── file-preview/
│   └── common/
│
├── tools/
│   ├── word-to-pdf/
│   │   ├── index.ts
│   │   ├── manifest.ts
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── processing/
│   │   ├── workers/
│   │   ├── validation/
│   │   ├── types/
│   │   └── __tests__/
│   │
│   ├── image-editor/
│   │   ├── index.ts
│   │   ├── manifest.ts
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── engine/
│   │   ├── workers/
│   │   ├── types/
│   │   └── __tests__/
│   │
│   └── future-tool/
│
├── styles/
├── test/
└── types/
```

This is the target organization, not a requirement to create empty folders. Introduce folders when the implementation actually needs them.

---

# 4. Tool Manifest Contract

Every tool must expose a `ToolManifest` through:

`src/tools/<tool-id>/index.ts`

The manifest provides the shell with the information needed to discover, display, route to, and load the tool. The current shell derives a tool route as `/tools/<id>` rather than storing a separate route field.

The registry rejects a declared `route`; adding explicit route support would require a coordinated contract and router change.

## Responsibilities of the manifest

- Unique identifier, display name, description, category, and search keywords.
- An icon used by the current catalog UI.
- A lazy-loaded component.
- A unique route, derived from the identifier unless an explicit route is introduced later.
- Accepted input formats, output formats, and capability metadata when a feature displays or relies on them.

Input and output format lists are optional manifest metadata and, when provided, are validated as unique file extensions or MIME types. They are not required until the catalog or another platform surface displays or relies on them. Capability metadata is not currently part of `ToolManifest`; do not imply capabilities that the tool does not implement.

## Example contract

```ts
import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

export type ToolCategory = 'document' | 'image' | 'text' | 'dev' | 'other';

export interface ToolManifest {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  category: ToolCategory;
  keywords: string[];
  inputFormats?: string[];
  outputFormats?: string[];
  component: LazyExoticComponent<ComponentType>;
}
```

The example shows the current typed contract. Optional format metadata must be validated and tested when supplied. Add further fields only when an application surface needs them, and update the type, validation, UI, and tests together.

## Manifest example

```ts
import { lazy } from 'react';
import { FileText } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'word-to-pdf',
  name: 'Word to PDF',
  description: 'Convert Word documents into PDF files.',
  icon: FileText,
  category: 'document',
  keywords: ['docx', 'word', 'document', 'pdf', 'convert'],
  component: lazy(() => import('./WordToPdfTool')),
};
```

Only advertise capabilities that the tool actually supports.

---

# 5. Tool Discovery and Lazy Loading

The application uses Vite's `import.meta.glob` to discover tool entry points.

Discovery and component loading are separate responsibilities.

- Discovery should collect lightweight manifests.
- The manifest should expose a lazy component.
- The actual tool implementation should only load when its route is visited.

## Example discovery

```ts
import type { ToolManifest } from './types';

const modules = import.meta.glob<{ manifest?: unknown }>('./*/index.ts', { eager: true });

const registry = validateToolManifests(
  Object.entries(modules).map(([source, module]) => ({
    source,
    manifest: module?.manifest,
  })),
);

export const tools = registry.tools.sort((a, b) => a.name.localeCompare(b.name));
export const registryErrors = registry.errors;
```

This example shows lightweight eager entry-point discovery, validation of each manifest value, and lazy loading of the actual tool component. Invalid manifests are excluded individually and retained in `registryErrors` with their source and actionable issues; duplicate IDs and derived routes exclude every conflicting registration.

## Requirements

- Every tool ID must be unique.
- Every derived or declared route must be unique.
- Required manifest fields and optional format metadata must be validated at registry initialization.
- Tool registration must not load heavy processing libraries.
- Individual tool chunks must be lazy-loaded.
- Unknown tool routes must display a proper not-found page.
- Invalid manifest values must not prevent unrelated valid manifests from registering; diagnostics are displayed on the catalog.
- Tool import and rendering failures must be isolated at the route and provide a catalog recovery link. Do not promise retry unless the import mechanism supports it.

Avoid eagerly importing tool implementation files through the registry.

---

# 6. Shared Core Architecture

The core contains reusable technical infrastructure.

It must remain independent of all concrete tools.

## 6.1 File infrastructure

Responsibilities:

- File selection and drag-and-drop integration.
- File metadata inspection.
- Small-prefix signature and extension/MIME consistency validation.
- Configurable file-size constraints when a product limit is defined.
- Duplicate detection where appropriate.
- Temporary file references.
- Preview support.
- Resource cleanup.

Tool-specific validation rules remain inside the tool.

The shared validator reads at most a small header sample, rejects empty files, checks extension and non-generic MIME consistency, and can enforce a caller-provided size limit. No hard input-size cap is currently configured: the product has not set a maximum and no representative resource measurements justify one. A DOCX ZIP signature does not establish a valid Office document; Mammoth remains responsible for parsing the package. Image signatures do not establish complete image validity; the browser decoder must still accept the file. Browser memory, decoder, and Canvas failures remain possible without a product size cap.

## 6.2 Processing infrastructure

The initial architecture does not require a generic processing engine. Tools own their algorithms and may own their processing state. Shared processing code is appropriate only where the initial workflows demonstrate a concrete, repeated need.

Potential shared responsibilities, only if justified, include:

- Job lifecycle.
- Job identification.
- Queue management.
- Progress reporting.
- Cancellation coordination.
- Error normalization.
- Worker lifecycle management.
- Resource cleanup.

When a tool exposes a job lifecycle, use the shared user-facing state vocabulary where applicable:

```text
queued
  ↓
validating
  ↓
processing
  ↓
finalizing
  ↓
completed
```

Failure paths:

```text
validating / queued / processing / finalizing
  ├── failed
  └── cancelled
```

These state names describe behavior, not a requirement for a shared coordinator or queue. Any cancellation, progress, and retry behavior must be supported by the actual operation.

Shared processing infrastructure must not contain DOCX conversion or image-editing algorithms. See D4 in [`DECISIONS.md`](DECISIONS.md).

## 6.3 Export infrastructure

Responsibilities:

- Download generation.
- Filename sanitization.
- MIME type and basic signature validation.
- ZIP creation.
- Duplicate filename handling.
- Temporary resource cleanup.

Tools provide their generated outputs. Shared integrity checks validate non-empty output, expected MIME type, and format-specific signatures without claiming full structural validity. The shared download helper sanitizes names, triggers the browser download, and delays object-URL revocation after a successful click; browser download completion is not observable. ZIP entries receive unique names to prevent silent collision overwrites. A centralized export service is not a prerequisite.

## 6.4 Storage infrastructure

Responsibilities:

- Application preferences.
- Theme persistence.
- Favorites.
- Recently used tools.
- Local project metadata.
- Explicitly supported local project persistence.

Use:

- `localStorage` for small preferences.
- `IndexedDB` for structured or larger local data.
- In-memory state for temporary processing data.

Never use `localStorage` for large uploaded files.

---

# 7. Optional Processing Adapter Boundary

Tools own their algorithms and may own their processing state. A shared coordinator is not required by this architecture. When multiple execution environments or demonstrated reuse justify a boundary, a processing adapter may be appropriate.

The following interface is illustrative only; it is not implemented or required. Consider it only if multiple execution environments become a demonstrated need.

```ts
export interface ProcessingInput {
  files: File[];
  options: unknown;
}

export interface ProcessingContext {
  jobId: string;
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

export interface ProcessingResult {
  files: Blob[];
  warnings?: string[];
}

export interface ProcessingAdapter {
  readonly id: string;

  canProcess(input: ProcessingInput): Promise<boolean>;

  execute(input: ProcessingInput, context: ProcessingContext): Promise<ProcessingResult>;
}
```

Potential implementations:

```text
Word-to-PDF
  └── BrowserDocxAdapter
  └── FutureServerDocxAdapter

Image Editor
  └── BrowserCanvasAdapter
  └── FutureWasmImageAdapter
```

If a coordinator is introduced, it should not need to know the internal algorithm.

Cancellation must be implemented by the actual adapter. A cancellation request must not be reported as successful if the underlying operation cannot be stopped.

Do not introduce adapters for every operation prematurely. Add this abstraction when multiple execution strategies or a genuine reuse requirement appears.

---

# 8. Data Flow and Privacy

The initial release is local-first. This is an approved product/architecture constraint; see D0 in [`DECISIONS.md`](DECISIONS.md).

## Standard processing flow

```text
User selects file
       ↓
Browser File API
       ↓
Shared file inspection
       ↓
Tool-specific validation
       ↓
Tool-owned processing state (shared coordination only if justified)
       ↓
Tool processing implementation
       ↓
Browser processing
       ↓
Output validation
       ↓
Browser download
       ↓
Temporary resource cleanup
```

## Privacy requirements

- Files are processed locally by default.
- No file uploads to a server in the initial release.
- No account is required for core functionality.
- Uploaded files are not retained after processing unless a feature explicitly requires local persistence.
- Persistent metadata and preferences are stored only for documented purposes.
- Users must be able to clear supported local history and project data.
- Analytics must not collect document or image contents.
- Third-party libraries must be evaluated for external network activity.

The application must clearly distinguish local processing from any future remote processing.

## Important browser limitations

The application must account for:

- Browser memory limits.
- Storage eviction.
- Unsupported file APIs.
- Codec availability.
- Web Worker failures.
- Large file processing.
- Browser-specific download behavior.

Offline shell availability does not guarantee that every processing operation works offline.

Service Worker updates remain in the waiting state until the user confirms an update. The shell
explains that applying an update reloads the app and can discard temporary work; only then does the
waiting worker activate and reload the page. First installation does not prompt for an update.

The video/link inspector parses URLs and performs its risk checks locally. It does not retrieve
remote metadata, thumbnails, or reputation results and does not send inspected URLs to external
services. Opening a validated link is a separate user action.

The video/link inspector's URL risk indicators are tool-owned local heuristics. They compare URL
structure with a small bundled official-domain list and do not contact arbitrary destinations,
expand redirects, or query a reputation service. A domain match is not a content or malware verdict;
shortened links remain unresolved. Do not remove these warnings or present local heuristics as
antivirus or live reputation results without an approved scanner integration.

The image collage tool owns its supported raster input signatures, layout geometry, per-image crop
focus and zoom, canvas preview, and PNG export under `src/tools/image-collage/`. Users can drag in
the crop canvas and zoom with the wheel; keyboard panning and explicit zoom/reset controls provide
alternatives. It validates files through shared file validation, draws sources sequentially without
retaining object URLs or decoded bitmaps, and has no dependency on the image editor or converter.
Custom canvases are bounded to 5,000 pixels per side and 20 megapixels; the browser preview scales
those dimensions without changing the requested export size.

---

# 9. Dependency Rules

These are mandatory architectural boundaries.

## Allowed dependencies

```text
app/          → core/
app/          → components/
app/          → tool manifests

tools/*       → core/
tools/*       → components/
tools/*       → their own internal modules

components/   → core contracts or shared types, when necessary
core/         → browser APIs and neutral shared utilities
```

## Forbidden dependencies

```text
tools/A       ✗→ tools/B
core/         ✗→ tools/*
core/         ✗→ concrete tool UI
shared UI     ✗→ concrete tool implementations
```

## Additional rules

1. Tools must never import another tool's internal files.
2. Core must never contain tool-specific business logic.
3. Heavy processing libraries must be imported only by the tool that needs them.
4. Shared components must remain domain-neutral.
5. Cross-cutting abstractions should only be introduced when there is a demonstrated reuse requirement.
6. Avoid circular dependencies.
7. Keep shared contracts small and stable.
8. Avoid global state for state that belongs to a single tool.
9. Do not create generic abstractions that make simple operations harder.
10. Any intentional boundary exception must be documented.

Enforce these rules through TypeScript path aliases, ESLint import restrictions, or dependency-boundary checks where practical.

---

# 10. Error Handling and Failure Isolation

Errors must be handled at the correct architectural level.

| Error type                   | Owner                        |
| ---------------------------- | ---------------------------- |
| Route and application errors | App shell                    |
| Tool rendering errors        | Tool error boundary          |
| File inspection errors       | Shared file infrastructure   |
| Tool validation errors       | Individual tool              |
| Processing errors            | Processing adapter / tool    |
| Export errors                | Shared export infrastructure |
| Persistence errors           | Storage infrastructure       |

Requirements:

- User-facing error messages must be understandable.
- Technical diagnostics must be separated from user-facing messages.
- Sensitive file content must not appear in logs.
- Failed jobs must not affect unrelated jobs.
- Retry should only be offered when technically appropriate.
- Error boundaries must provide a recovery path.

---

# 11. Testing Architecture

Testing ownership follows architectural ownership.

## App shell tests

- Navigation.
- Routing.
- Tool discovery.
- Search and filtering.
- Favorites.
- Recently used tools.
- Theme persistence.
- Global error handling.

## Core tests

- File validation.
- Job lifecycle.
- Queue behavior.
- Cancellation.
- Error normalization.
- Export.
- Storage.
- Resource cleanup.

## Tool-specific tests

- Input validation.
- Processing correctness.
- Supported file formats.
- Invalid files.
- Large files.
- Output integrity.
- Cancellation.
- Regression fixtures.

## End-to-end tests

- Upload → Process → Download.
- Batch processing.
- Partial failure.
- Route navigation.
- Browser refresh.
- Offline shell behavior.
- Mobile responsiveness.

A tool cannot be considered complete merely because its interface renders.

---

# 12. Future Backend Compatibility

The initial architecture must not require a backend.

However, it should avoid unnecessarily coupling business logic to browser-only assumptions.

A future backend may provide:

- Complex DOCX rendering.
- OCR.
- Large-file processing.
- Cloud project storage.
- Authentication.
- Synchronization.
- Public APIs.

These capabilities must be introduced through explicit interfaces or adapters.

Do not introduce a backend, database, Redis, microservices, or container orchestration without a demonstrated requirement.

A future backend must not silently change the privacy behavior of existing tools.

---

# 13. Architectural Decision Rules

Before introducing a new shared abstraction, ask:

1. Is this genuinely needed by more than one tool?
2. Does it belong to the application shell or core?
3. Would sharing it create unwanted coupling?
4. Can the abstraction remain independent of concrete tools?
5. Is the added complexity justified?
6. Can it be tested independently?

If the answer is unclear, keep the implementation inside the tool until a real reuse requirement emerges.

---

# 14. Architecture Definition of Done

The architecture is considered correctly implemented when:

- The shell does not depend on concrete tool implementations.
- Tools can be independently developed and tested.
- Tool discovery works through the registry.
- Tool components are lazy-loaded.
- Core remains independent of concrete tools.
- Tools do not import one another.
- Shared infrastructure is reused where appropriate.
- Heavy processing dependencies do not unnecessarily increase initial bundle size.
- File processing follows the documented privacy model.
- Failures are isolated.
- Temporary resources are cleaned up.
- Architectural restrictions are tested or enforced.
- Documentation reflects the actual repository.

**Final principle:**

Build a platform where adding a new tool is primarily a matter of implementing a tool module and registering its manifest—not modifying the application architecture or rebuilding shared infrastructure.
