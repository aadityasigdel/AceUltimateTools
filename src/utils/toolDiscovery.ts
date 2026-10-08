import type { HistoryEntry } from './history';
import type { ToolManifest, ToolCategory } from '../tools/types';

const SEARCH_STOP_WORDS = new Set(['a', 'an', 'change', 'for', 'make', 'of', 'the', 'to', 'with']);

export interface ToolDiscoveryFilters {
  query: string;
  category: ToolCategory | 'all';
  favoriteIds?: readonly string[];
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function filterTools(
  tools: readonly ToolManifest[],
  filters: ToolDiscoveryFilters,
): ToolManifest[] {
  const queryTokens = normalize(filters.query)
    .split(/\s+/)
    .filter((token) => token && !SEARCH_STOP_WORDS.has(token));
  const favoriteIds = filters.favoriteIds ? new Set(filters.favoriteIds) : null;

  return tools.filter((tool) => {
    if (filters.category !== 'all' && tool.category !== filters.category) return false;
    if (favoriteIds && !favoriteIds.has(tool.id)) return false;
    if (queryTokens.length === 0) return true;

    const searchableText = normalize(
      [tool.id, tool.name, tool.description, tool.category, ...tool.keywords].join(' '),
    );
    return queryTokens.every((token) => searchableText.includes(token));
  });
}

export function getRecentTools(
  tools: readonly ToolManifest[],
  history: readonly HistoryEntry[],
  limit = 3,
): ToolManifest[] {
  const toolsById = new Map(tools.map((tool) => [tool.id, tool]));
  const recentTools: ToolManifest[] = [];
  const seenIds = new Set<string>();

  for (const entry of history) {
    if (seenIds.has(entry.toolId)) continue;
    seenIds.add(entry.toolId);
    const tool = toolsById.get(entry.toolId);
    if (tool) recentTools.push(tool);
    if (recentTools.length === limit) break;
  }

  return recentTools;
}
