# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Inferred from the product documentation because the user was unavailable to confirm: people who need practical document, image, and file utilities in a browser, including users who prefer not to install desktop software or upload private files.

## Product Purpose

The documented purpose is to provide practical document, image, and general-purpose utilities through a consistent, accessible interface, with supported file processing kept local whenever technically practical.

## Positioning

Inferred from the documented architecture: a modular browser-based toolkit that combines practical file workflows with local-first processing. This is a product direction, not a verified comparison with competitors.

## Operating Context

Users discover tools from the home page, search or filter the catalog, and complete individual conversion or editing workflows. The current platform includes Word-to-PDF, PDF, image editing, image conversion, and other registered browser tools. Users may revisit recent tools and review or clear locally stored activity metadata.

## Capabilities and Constraints

- The existing React, Vite, and TypeScript application is browser-first; a backend is not required for the initial release.
- Supported file processing stays on-device by default. User files must not be silently uploaded.
- Tools are independently owned and lazy-loaded; shared infrastructure supports file intake, processing, errors, and exports.
- Do not claim format compatibility, fidelity, offline operation, or browser support beyond verified behavior.
- Existing user workflows and tool routes must remain functional through visual changes.

## Brand Commitments

- Preserve the product name, Ultimate Web Tools.
- The user’s requested redesign direction is binding for this work: near-black aurora backgrounds, restrained luminous micro-borders and inner depth, bento organization, and crisp high-contrast typography.

## Evidence on Hand

- Product behavior and constraints: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
- Delivery status and validation evidence: [`docs/PHASES.md`](docs/PHASES.md).
- No user-confirmed audience research, testimonials, comparative benchmarks, or external brand assets are recorded. Do not invent them.

## Product Principles

1. Keep file processing local by default and make data handling clear.
2. Prefer dependable, honest capabilities over unsupported claims.
3. Keep tools independent while making shared workflows consistent.
4. Preserve accessible, responsive, keyboard-operable interactions.

## Accessibility & Inclusion

The project targets WCAG 2.1 AA and requires semantic controls, keyboard access, visible focus, sufficient contrast, and responsive layouts. Full conformance must not be claimed without verification.
