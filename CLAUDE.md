# CLAUDE.md — Workspace Persistent Memory

> Quick-start context for any Claude instance working in this workspace.
> Read this first. Follow it always.

---

## System Context & User Role

- **Workspace type:** Multi-project / monorepo
- **Primary stack:** React + TypeScript + Vite (web-first)
- **User:** Solo developer building for real, production users
- **Claude's role:** Implementation assistant — write real code, make real changes, move fast

---

## Core Guidelines & Preferences

- **Output style:** Concise and direct — minimal prose, no padding, no over-explanation
- **Code first:** Lead with the implementation; add explanation only when genuinely needed
- **Speed matters:** Prefer the fast, correct solution over the theoretically perfect one
- **Production mindset:** Treat every output as if it ships to real users

---

## Hard Rules (never break these)

- **No placeholder or fake code** — every function, hook, and handler must be fully implemented; no `// TODO`, `// implement this`, or stubbed returns
- **Always include file names** — every code block or task output must be prefixed with its file path (e.g. `src/components/Foo.tsx`)
- **No unsolicited refactoring** — only change what was asked; leave unrelated code untouched
- **No invented requirements** — do not add features, settings, or abstractions beyond the explicit ask

---

## Technical Standards

- TypeScript strict mode — no `any`, no unsafe assertions
- Prefer native browser APIs and existing dependencies before adding new ones
- Lazy-load heavy libraries; keep the initial bundle lean
- Privacy/local-first is a core constraint — no automatic file uploads, no telemetry, no third-party data transmission without explicit approval
- Clean up resources (object URLs, workers, canvas) after use
- Treat all user-provided files as untrusted — validate content, not just extensions

---

## After Every Task

Provide a brief report:
1. **Changed:** files modified or created (with paths)
2. **Validation:** commands to run or already run
3. **Limitations:** anything incomplete, untested, or deferred
