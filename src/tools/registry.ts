import { getToolRoute, validateToolManifests } from './registryValidation';

const modules = import.meta.glob<{ manifest?: unknown }>('./*/index.ts', {
  eager: true,
});

const registry = validateToolManifests(
  Object.entries(modules).map(([source, module]) => ({
    source,
    manifest: module?.manifest,
  })),
);

export const tools = registry.tools.sort((a, b) => a.name.localeCompare(b.name));
export const registryErrors = registry.errors;
export { getToolRoute };

export function getToolById(id: string) {
  return tools.find((tool) => tool.id === id);
}
