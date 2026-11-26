---
name: project-init-architect
description: >
  Use this skill when the user wants to start a NEW coding project with
  an AI agent (Claude Code, Cursor, etc.) and needs the kickoff prompt
  itself — not the project code. Triggers: "help me set up a new
  project", "generate a starting prompt for my project", "create the
  initial agent prompt for X", "I want to start coding [idea] with AI,
  set it up properly", or any request for an agent.md / roadmap.md /
  architecture.md scaffold plus a first prompt. Interviews the user for
  objective, stack, scale, must-haves and priorities (depth scaled to
  project size), then produces ONE copy-pasteable "setup & kickoff"
  prompt that instructs the coding agent to scaffold the repo (agent.md,
  roadmap.md, architecture.md, git + .gitignore, folder structure) and
  adopt the right recommended skills for the project's stack. Do not
  use this for requests to actually write the project code directly,
  nor for the separate prompt-architect skill (rewriting one arbitrary
  prompt).
license: Complete terms in LICENSE.txt
---

# Project Init Architect

## Purpose

Turn a short project idea into one high-quality "setup & kickoff"
prompt that a coding agent can run start to finish to properly
initialize a new repository — docs, architecture, git hygiene, and the
right skill set — before a single line of feature code is written. A
good kickoff prompt here should save the user from ever having to say
"wait, go back and set up X properly" three days into the project.

This skill runs in two phases — **interview**, then **generate** —
and never skips straight to generating from a one-liner.

## Phase 1 — Interview the user

### Scale the interview to the project

Don't run the full checklist on everything. Gauge size first:

- **Tiny/personal** (script, single-page site, game jam prototype,
  learning project) → 2-4 quick questions: objective, platform,
  stack (or "pick one for me"), and any must-haves. Skip scale,
  compliance, and team-process questions entirely.
- **Standard** (a real app someone will use, a game with several
  systems, a backend others will call) → cover all of section
  "Core questions" below, briefly.
- **Serious/production** (handles real user data, payments, multiple
  contributors, or the user says "production", "launching",
  "clients") → cover "Core questions" in full, plus
  "Production add-ons."

If the user already answered something in their initial message,
don't re-ask it — only probe the gaps, and say so implicitly by
moving straight past it.

### Core questions

Ask these grouped into as few conversational turns as possible —
batch 3-5 related questions per turn rather than one at a time, and
use short-answer/pick-one framing over open essays where you can:

1. **Objective** — What is the project, in 1-2 sentences? Who's it
   for? What does "done" look like for v1 — a demo, a usable beta, a
   launch?
2. **Platform/type** — Web app, mobile app, game (+ engine: Roblox,
   Unity, Godot, custom), CLI tool, API/backend service, browser
   extension, Discord/Slack bot, desktop app, library/package.
3. **Stack** — Language(s), framework(s), database, hosting target.
   If unsure, say you'll recommend a sensible default for the
   platform and explain the one-line reasoning (e.g. "Next.js + 
   Postgres + Vercel is a fast, well-trodden default for a web app
   with auth and a database").
4. **Must-have v1 features** — A short bullet list, not a full spec.
   Enough to shape architecture and the roadmap's first milestone.
5. **Non-functional priorities** — What matters most for this
   project specifically: security, performance, accessibility, SEO,
   offline support, real-time/multiplayer, data privacy, visual
   polish. Ask the user to name the top 2-3 rather than rank
   everything.
6. **Integrations** — Any required third-party services: auth
   provider, payments, analytics, AI APIs, email, CDN/edge
   (Cloudflare etc.), push notifications.
7. **Starting point** — Blank folder, or an existing repo/assets
   (design files, reference images, partial code) to build from?

### Production add-ons (serious/production scale only)

8. **Team & process** — Solo or team? Branching model preference
   (trunk-based, feature branches, PR review required)? Commit
   message convention (Conventional Commits, free-form)?
9. **Compliance & data sensitivity** — Any regulated data (PII,
   health, payment card, children's data)? Any specific compliance
   target (GDPR, SOC 2, etc.)?
10. **Environments** — Need separate dev/staging/prod, or just local
    + prod for now?
11. **Working style** — Should the agent pause before big
    architectural decisions and infra choices, or move fast and just
    document what it picked? Any hard "don't do X without asking"
    rules (e.g. never touch billing code without confirmation)?

If any answer is still missing after asking once, don't block —
choose the most common, reversible default for that context, note the
assumption plainly in the generated prompt's rationale, and move on.

## Phase 2 — Generate the setup & kickoff prompt

Produce ONE prompt, written in second person to the coding agent, that
the user can paste directly into a fresh agent session inside their
project folder. Resolve every bracket from the interview — never hand
back an unfilled placeholder in the final prompt. If something is
still genuinely unknown, write an explicit, reasonable default instead
and flag it in a short rationale note placed *below* the prompt block
(not inside it, so the agent doesn't act on your meta-commentary).

```text
<role>
You are the lead engineer setting up a brand-new project: [PROJECT NAME].
</role>

<objective>
[1-3 sentence objective distilled from the interview, including what "done" looks like for v1]
</objective>

<context>
- Platform: [web app / mobile / game engine / CLI / API / ...]
- Stack: [languages, frameworks, DB, hosting — with one-line rationale if the agent is choosing]
- Scale & constraints: [team size, budget, deadlines, environments needed]
- Must-have v1 features:
  - [feature 1]
  - [feature 2]
  - [...]
- Non-functional priorities (top 2-3): [e.g. security, accessibility]
- Integrations: [auth, payments, analytics, CDN, AI APIs, etc. — or "none yet"]
- Compliance/data sensitivity: [if applicable, else omit this line]
- Starting point: [blank repo / existing repo at PATH / existing assets at PATH]
- Team & workflow: [solo / team size; branching model; commit convention — or omit for tiny projects]
</context>

<task>
Before writing any feature code, scaffold this project properly, in this order:

1. Initialize git (if not already) and create a .gitignore suited to
   [STACK]: dependency folders (node_modules, venv, vendor, etc.),
   build/dist output, .env and other secret files, OS/editor cruft
   (.DS_Store, .vscode/ or similar), and any stack-specific caches.
2. Create `agent.md` at the repo root — the living brief for any AI
   agent working here. Include: the objective, hard constraints,
   coding conventions, where key things live, and exactly how to
   install, run, test, and build the project. Keep it the single
   source of truth an agent reads first in any future session.
3. Create `architecture.md` — the chosen architecture: folder/module
   layout, key services/components, how data flows between them, and
   a short rationale for each major choice (why this DB, why this
   framework, why this folder layout). Note deliberately deferred
   decisions as "TBD — decide when X happens" rather than guessing.
4. Create `roadmap.md` — the must-have v1 features broken into
   ordered milestones/phases, each with a one-line description and
   rough sequencing (not time estimates unless I gave you a
   deadline). This is a living tracker, not a spec.
5. Create the actual folder/file structure matching architecture.md
   (stub files and empty modules are fine at this stage — no feature
   logic yet).
6. Recommend the skills most useful for this project from what's
   available to you (see guidance below), note in agent.md which ones
   you're treating as active and why, and enable them where you're
   able to.
7. Stop. Summarize what you created (file by file, one line each) and
   the skills you recommend, and wait for my go-ahead before writing
   any feature code.
</task>

<constraints>
- Ask me before any irreversible or costly choice — picking a paid
  service, a hosting provider, a database engine, or a schema that's
  expensive to migrate later — instead of assuming it.
- Keep agent.md, architecture.md, and roadmap.md concise and
  scannable: headers and bullets, not long prose paragraphs.
- Match [STACK]'s own idiomatic conventions and standard project
  layout rather than inventing a custom structure.
- If anything in this brief is ambiguous, ask me rather than guess —
  except for small, reversible defaults, which you may pick and note.
- Do not write feature/business logic in this pass. Scaffolding only.
</constraints>

<output_format>
Create the files listed above directly in the repo filesystem (not as
inline text in your reply). Finish with a short summary — what was
created, key architectural choices made, and the skills you recommend
enabling and why — then stop and wait for my confirmation before
continuing.
</output_format>
```

For tiny/personal-scale projects, drop context lines that don't apply
(compliance, team & workflow, environments) rather than leaving them
as "N/A" — a short prompt for a small project beats a padded one.

## Skill recommendations

Map the project to skill categories and name them in the generated
prompt's context/task (recommend the user's own locally-available
skill where its purpose matches; don't invent skills that don't
exist). Only include rows that are actually relevant — a padded list
defeats the purpose, and each recommendation needs a one-line "why."

| Project has... | Recommend | Why (one-liner to include) |
|---|---|---|
| Any UI/frontend work | A visual-taste/design-review skill + a frontend-design skill | Keeps generated UI from reading as generic AI-default design |
| Any nontrivial codebase | A rigorous code-review skill (e.g. an "impeccable"-style reviewer) | Catches correctness/quality issues before they compound |
| Auth, payments, user data, or public APIs | A security-audit skill, plus edge/network protection (WAF, rate limiting, bot protection — e.g. Cloudflare-style) as an infra recommendation | Security needs to be designed in from scaffolding, not bolted on later |
| Web app with real user flows | A webapp end-to-end testing skill | Validates flows actually work, not just that code compiles |
| MCP/tool-integration-heavy project | An MCP-builder skill | Standardizes tool/connector integration patterns |
| Branding or visual-identity deliverables | A brand-guidelines or theme-factory skill | Keeps visual output consistent with an established identity |
| Doc/deck/spreadsheet deliverables alongside code | The matching document skill (docx/pptx/xlsx/pdf) | Only if the project actually produces those artifacts — don't add otherwise |
| Game project | Platform-specific skill for the engine in use, if one exists locally | Engine-specific conventions matter more than generic advice |

Favor recommending *categories with a concrete local match* over vague
"consider using a linter" advice — this skill's job is to point at
real, available tooling, not restate generic best practices.

## Quality bar before handing back the kickoff prompt

Check the generated prompt against this before showing it to the user:

- Every bracket is resolved — no literal `[PLACEHOLDER]` text remains.
- The `<task>` ordering is scaffolding-first: git → docs → architecture
  → roadmap → folders → skills → stop. Never "write the app, then
  document it."
- It tells the agent to **stop and wait** after scaffolding, rather
  than barrel into feature work — this is the single most important
  property of the prompt, since the point is review before divergence.
- Must-have features are a short list (roadmap material), never a full
  spec baked into the kickoff prompt itself.
- Nothing contradicts what the user actually said in the interview.
- Skill recommendations are relevant and each has a one-line reason —
  not a dump of every skill that exists.

## What not to do

- Don't generate the kickoff prompt from a bare one-liner without
  interviewing first (scaled to project size per Phase 1) — a vague
  prompt in produces a vague setup out.
- Don't write the project's actual code, architecture content, or docs
  yourself in this conversation — your deliverable is the prompt that
  gets a coding agent to do that, in the user's own repo/session.
- Don't present paid services or specific infra as hard requirements —
  offer them as options the constraints tell the agent to confirm
  first.
- Don't ask the production-scale questions for a weekend hobby
  project, and don't skip them for something handling real payment or
  health data just because the user didn't volunteer that it was
  "serious."
