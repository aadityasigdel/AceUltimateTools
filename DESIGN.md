# Design system

## Direction

The app uses an Operate-first, code-led night-sky atlas direction: a near-black blue-violet ground, restrained cyan/blue/violet aurora glows, crisp system typography, and an asymmetrical bento layout. The visual treatment stays subordinate to finding and completing a tool workflow. Borders are thin and surfaces use subtle highlights rather than heavy glass effects or decorative imagery.

## Foundations

- **Typography:** Aptos, Segoe UI Variable, Segoe UI, then the platform sans-serif stack. Use strong, compact headings and readable body text with the global 1.5 line-height.
- **Color:** Components consume semantic CSS variables (`--color-ink`, `--color-muted`, `--color-accent`, `--color-border`, `--color-surface`, and `--color-background`) rather than fixed colors. The aurora is an ambient accent, not a content layer.
- **Surfaces:** Use restrained borders, raised surfaces, and existing shadow tokens to separate cards, controls, dialogs, and work areas. Keep primary actions visually distinct and keyboard focus visible.
- **Density:** Give the active task priority. Use clear headings, short supporting copy, and consistent control sizing; avoid adding decorative panels that compete with search or tool work.

## Layout

- **Home:** A search-led, two-column bento workspace pairs the task introduction with privacy and recent-tool context, then the tool catalog with local activity. The shared shell expands to 1920px on large screens with fluid side gutters; catalog cards remain scannable and category filters stay adjacent to discovery.
- **Responsive:** Collapse the bento columns into a single reading-order stack on narrow viewports. Keep search and primary actions easy to reach, and prevent horizontal overflow.
- **Tool pages:** Keep a clear back link, one prominent tool heading, and a focused work area. Standard tool content can grow to 1600px and the image converter to 1800px. Processing controls and results belong to the relevant tool, not the global shell.
- **App shell:** Keep brand navigation on the left and theme/shortcut controls on the right, with compact controls on mobile.

## Themes

The selectable themes are **System**, **Light**, **Dark**, **Midnight**, **Forest**, and **Rose**. New installations default to Midnight; a saved preference continues to take precedence. System follows the device color scheme. Each palette maps to the shared semantic tokens so components retain consistent hierarchy and interaction states.

## Accessibility and motion

Use semantic controls with accessible names, visible focus, and sufficient contrast. Preserve keyboard access and responsive behavior. Honor `prefers-reduced-motion` by removing nonessential animation and transitions.

## Implementation references

- Global tokens, theme palettes, component styles, responsive rules, and reduced-motion behavior: `src/styles/globals.css`
- Theme selection and app-shell controls: `src/app/AppShell.tsx`
- Home discovery and bento structure: `src/pages/Home.tsx`
- Focused tool-page structure: `src/pages/ToolPage.tsx`
- Theme preference persistence and system color-scheme behavior: `src/utils/theme.ts`
