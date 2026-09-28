import type { ToolManifest } from './types';

const modules = import.meta.glob<{ manifest: ToolManifest }>('./*/index.ts', {
  eager: true,
});

export const tools = Object.values(modules)
  .map((module) => module.manifest)
  .filter(Boolean)
  .sort((a, b) => a.name.localeCompare(b.name));

export const getToolById = (id: string) => tools.find((tool) => tool.id === id);
