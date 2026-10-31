# Ultimate Web Tools

Privacy-first browser tools for converting, editing, and transforming files without uploading them.

## Current status

The React/Vite shell, typed tool contract, auto-discovery registry, local tool discovery, theme preferences, and browser-based document and image tools are in place. Feature tools are added incrementally.

## Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Install and use offline

Create a production build with `npm run build`, then serve it with `npm run preview`. On a secure origin (HTTPS or localhost), the app can be installed from the browser and its shell and bundled tool assets are cached for offline use after the first visit.

The service worker only caches the app shell and build assets. It does not cache arbitrary requests, uploaded files, or processing results. Tool processing remains in the browser.

## Commands

| Command            | Purpose                                  |
| ------------------ | ---------------------------------------- |
| `npm run dev`      | Start the Vite development server        |
| `npm run build`    | Type-check and create a production build |
| `npm run test`     | Run unit tests                           |
| `npm run test:e2e` | Run Playwright tests                     |
| `npm run lint`     | Run ESLint                               |
| `npm run format`   | Format files with Prettier               |

## Repository map

- `src/app/` — application composition and routing
- `src/core/` — shared components, hooks, utilities, and state
- `src/layout/` — shell layout
- `src/tools/` — independently deployable-in-spirit tool modules
- `docs/` — requirements, architecture, decisions, the canonical phases roadmap, and contributor guides
- `skills/` — reusable implementation playbooks for future tools
- `tests/` — unit and end-to-end tests

Read [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) for product acceptance criteria, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for technical boundaries, [docs/DECISIONS.md](docs/DECISIONS.md) for approved and unresolved decisions, and [docs/PHASES.md](docs/PHASES.md) for the canonical roadmap. Read [docs/ADDING_A_TOOL.md](docs/ADDING_A_TOOL.md) before adding a tool.
"# AceUltimateTools"
