# Ultimate Web Tools

Privacy-first browser tools for converting, editing, and transforming files without uploading them.

## Current status

The project is at the foundation stage. The React/Vite shell, typed tool contract, auto-discovery registry, and documentation structure are in place. Feature tools are added incrementally.

## Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and create a production build |
| `npm run test` | Run unit tests |
| `npm run test:e2e` | Run Playwright tests |
| `npm run lint` | Run ESLint |
| `npm run format` | Format files with Prettier |

## Repository map

- `src/app/` — application composition and routing
- `src/core/` — shared components, hooks, utilities, and state
- `src/layout/` — shell layout
- `src/tools/` — independently deployable-in-spirit tool modules
- `docs/` — requirements, architecture, phases, roadmap, and contributor guides
- `skills/` — reusable implementation playbooks for future tools
- `tests/` — unit and end-to-end tests

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing boundaries and [docs/ADDING_A_TOOL.md](docs/ADDING_A_TOOL.md) before adding a tool.
"# AceUltimateTools" 
