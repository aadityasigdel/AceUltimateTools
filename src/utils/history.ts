export type HistoryEventType = 'tool-used' | 'conversion' | 'image-export';

export interface HistoryEntry {
  id: string;
  type: HistoryEventType;
  toolId: string;
  label: string;
  createdAt: string;
  metadata?: Record<string, string | number>;
}

const STORAGE_KEY = 'ultimate-web-tools:history';
const MAX_ENTRIES = 50;

function canUseStorage(): boolean {
  return typeof window !== 'undefined' && Boolean(window.localStorage);
}

export function readHistory(): HistoryEntry[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is HistoryEntry => {
      if (!entry || typeof entry !== 'object') return false;
      const value = entry as Partial<HistoryEntry>;
      return (
        typeof value.id === 'string' &&
        typeof value.toolId === 'string' &&
        typeof value.label === 'string' &&
        typeof value.createdAt === 'string'
      );
    });
  } catch {
    return [];
  }
}

export function recordHistory(entry: Omit<HistoryEntry, 'id' | 'createdAt'>): HistoryEntry {
  const next: HistoryEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
  };
  if (canUseStorage()) {
    const entries = [next, ...readHistory()].slice(0, MAX_ENTRIES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }
  return next;
}

export function clearHistory(): void {
  if (canUseStorage()) window.localStorage.removeItem(STORAGE_KEY);
}

export function historyStorageKey(): string {
  return STORAGE_KEY;
}
