# Adding a Tool

1. Create `src/tools/<tool-id>/`.
2. Add a component and an `index.ts` manifest.
3. Keep tool-specific validation and processing inside the tool folder. For files, reuse the shared primitives in `src/core/files/validation.ts`, `integrity.ts`, and `download.ts` where they fit; define accepted formats in the tool, and do not invent a hard size cap without product requirements or measurements.
4. Add unit tests for pure transformations and an end-to-end test for the primary flow.
5. Check [`PHASES.md`](PHASES.md) for the canonical roadmap and update it only when the tool changes an approved phase deliverable or status.

Example:aw

```ts
import { lazy } from 'react';
import { Wand2 } from 'lucide-react';
import type { ToolManifest } from '../types';

export const manifest: ToolManifest = {
  id: 'my-tool',
  name: 'My Tool',
  description: 'A concise explanation of the user outcome.',
  icon: Wand2,
  category: 'other',
  keywords: ['example'],
  component: lazy(() => import('./MyTool')),
};
```
