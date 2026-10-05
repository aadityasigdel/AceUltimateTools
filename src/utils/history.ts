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

export interface HistoryReadResult {
  entries: HistoryEntry[];
  error: string | null;
}

export interface HistoryWriteResult {
  entry: HistoryEntry;
  error: string | null;
}

export function readHistoryState(): HistoryReadResult {
  if (typeof window === 'undefined') return { entries: [], error: null };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { entries: [], error: null };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        entries: [],
        error: 'Saved history could not be read. Clear it to start a new history.',
      };
    }
    const entries = parsed.filter((entry): entry is HistoryEntry => {
      if (!entry || typeof entry !== 'object') return false;
      const value = entry as Partial<HistoryEntry>;
      return (
        typeof value.id === 'string' &&
        typeof value.toolId === 'string' &&
        typeof value.label === 'string' &&
        typeof value.createdAt === 'string' &&
        (value.type === 'tool-used' || value.type === 'conversion' || value.type === 'image-export')
      );
    });
    return { entries, error: null };
  } catch {
    return { entries: [], error: 'History could not be read on this device.' };
  }
}

export function readHistory(): HistoryEntry[] {
  return readHistoryState().entries;
}

export function recordHistory(entry: Omit<HistoryEntry, 'id' | 'createdAt'>): HistoryWriteResult {
  const next: HistoryEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
  };
  if (typeof window === 'undefined') return { entry: next, error: null };
  const history = readHistoryState();
  if (history.error) return { entry: next, error: history.error };
  try {
    const entries = [next, ...history.entries].slice(0, MAX_ENTRIES);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return { entry: next, error: null };
  } catch {
    return { entry: next, error: 'History could not be saved on this device.' };
  }
}

export function clearHistory(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function historyStorageKey(): string {
  return STORAGE_KEY;
}
