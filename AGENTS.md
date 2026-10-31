# AGENTS.md — AI Development Instructions

## 1. Mission

Build **Ultimate Web Tools**, a modular, privacy-first productivity platform using React, Vite, and TypeScript.

- Browser-first, local-first processing.
- No backend or automatic file uploads in the initial release.
- Prioritize correctness, security, performance, accessibility, and maintainability.
- Prefer the simplest solution that fully satisfies the requirements.

## 2. Source of Truth

Before implementation, consult the relevant project documents:

| Document | Authority |
|---|---|
| [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) | Product behavior and acceptance criteria |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System structure and dependency boundaries |
| [`docs/PHASES.md`](docs/PHASES.md) | Canonical development roadmap, phases, and status |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Approved decisions, implementation choices, and unresolved questions |

**Rules:**
- Follow existing documented decisions.
- Do not invent requirements or silently change approved decisions.
- If documents conflict, identify the conflict before making consequential changes.
- If a technical decision is unresolved, investigate it before implementation.
- Do not duplicate entire specifications in code comments or other documentation.

## 3. Mandatory Workflow

For every task:

1. **Inspect:** Examine relevant files, existing patterns, dependencies, and tests.
2. **Plan:** Identify the smallest affected scope, dependencies, and risks.
3. **Implement:** Make focused changes that satisfy the acceptance criteria.
4. **Verify:** Run relevant tests, type checks, linting, and build checks.
5. **Review:** Check regressions, security, privacy, accessibility, and performance.
6. **Document:** Update affected documentation and report actual results.

Do not assume existing code is correct. Do not rewrite working systems unnecessarily.

For small, low-risk changes, keep planning brief. Do not create unnecessary plans, abstractions, or documentation.

## 4. Architecture and Code Quality

- Use TypeScript with strict mode enabled.
- Follow existing project conventions before introducing new patterns.
- Keep tools isolated under `src/tools/<tool-name>/`.
- Keep reusable infrastructure in the established shared `src/core/` modules.
- Reuse existing UI components; do not create duplicate shared components.
- Tools may depend on core, but must not import other concrete tools.
- Core must not depend on concrete tools.
- Keep tool-specific business logic and dependencies inside their tool.
- Lazy-load tool pages and heavy processing libraries.
- Avoid circular dependencies and unnecessary global state.
- Prefer small, focused, readable functions with explicit types.
- Handle errors explicitly; never silently swallow failures.
- Avoid `any`, unsafe type assertions, duplicated logic, and unexplained constants.
- Do not add abstractions until reuse or complexity justifies them.

## 5. Dependencies and Implementation

- Prefer existing dependencies and native browser APIs.
- Add a dependency only when it provides clear value over a simpler alternative.
- Check maintenance, compatibility, security, licensing, and bundle impact before adding major libraries.
- Do not replace established libraries or architecture without justification.
- Avoid premature backend services, databases, queues, microservices, or infrastructure.
- Do not implement future roadmap features unless explicitly requested.
- Never create placeholder functionality that appears operational.
- Do not claim support for browser APIs, formats, or capabilities without verification.

## 6. Privacy and Security

- Keep file processing local by default.
- Never upload files, add telemetry, or introduce analytics without explicit approval.
- Treat all uploaded files as untrusted.
- Validate file content and resource limits; never rely only on extensions.
- Sanitize filenames and handle active formats safely.
- Never execute user-provided content or scripts.
- Do not expose file contents or sensitive metadata in logs.
- Avoid unnecessary persistence of file data.
- Clean up object URLs, workers, buffers, and rendering resources.
- Preserve original files and prevent unintended overwrites.

## 7. Performance and User Experience

- Keep expensive processing off the main thread when appropriate.
- Avoid unnecessary file copies and excessive concurrency.
- Lazy-load routes and heavy dependencies.
- Handle large files and resource failures gracefully.
- Provide meaningful loading, empty, success, and error states.
- Report measurable progress honestly; use indeterminate progress when necessary.
- Support cancellation only when the underlying operation can actually stop.
- Maintain responsive layouts and consistent interaction patterns.

## 8. Accessibility

- Use semantic HTML and accessible labels.
- Support keyboard navigation and visible focus.
- Maintain sufficient contrast.
- Provide accessible validation, errors, dialogs, and status announcements.
- Respect reduced-motion preferences.
- Follow the project's WCAG 2.1 AA target.

## 9. Testing and Validation

- Add or update tests for changed behavior.
- Unit-test pure logic and critical processing functions.
- Integration-test shared infrastructure and tool workflows.
- Add end-to-end tests for critical user journeys.
- Test failure cases, not only successful inputs.
- Verify mixed-success batches and independent file failures where applicable.
- Test resource cleanup and cancellation where supported.
- Run the smallest relevant checks first, followed by broader checks when appropriate.

Never:
- Claim a test passed if it was not executed.
- Ignore failing checks without reporting them.
- Remove or weaken tests merely to make a build pass.
- Mark incomplete or simulated functionality as complete.

## 10. Change Discipline

- Make the smallest complete change that solves the task.
- Preserve unrelated functionality and user changes.
- Avoid unnecessary file moves, renaming, formatting churn, and refactoring.
- Do not modify unrelated modules.
- Do not silently change public contracts or shared interfaces.
- Update tests and documentation when behavior or contracts change.
- Record significant architectural decisions in [`docs/DECISIONS.md`](docs/DECISIONS.md).

## 11. Definition of Done

A task is complete only when:

- Requested functionality is implemented.
- Relevant acceptance criteria are satisfied.
- Appropriate validation has been executed.
- Errors and important edge cases are handled.
- No known critical regression remains.
- Privacy, security, accessibility, and performance implications are reviewed.
- Relevant documentation is updated.

## 12. Completion Report

After each task, provide a concise report:

1. **Implemented:** What changed.
2. **Files:** Important files created or modified.
3. **Validation:** Commands executed and actual results.
4. **Limitations:** Known issues, unsupported cases, or untested behavior.
5. **Documentation:** Documents updated, if applicable.

Be factual. Distinguish implemented, tested, partially supported, and unverified functionality.