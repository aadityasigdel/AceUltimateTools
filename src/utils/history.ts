export type HistoryEventType = 'tool-used' | 'conversion' | 'image-export';
export type HistoryStatus = 'completed' | 'partial' | 'failed';

export interface HistoryEntry {
  id: string;
  type: HistoryEventType;
  status: HistoryStatus;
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

function isHistoryMetadata(value: unknown): value is Record<string, string | number> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value).every(
    (item) => typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item)),
  );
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
    const entries = parsed.flatMap((entry): HistoryEntry[] => {
      if (!entry || typeof entry !== 'object') return [];
      const value = entry as Partial<HistoryEntry>;
      if (
        typeof value.id === 'string' &&
        typeof value.toolId === 'string' &&
        typeof value.label === 'string' &&
        typeof value.createdAt === 'string' &&
        (value.type === 'tool-used' || value.type === 'conversion' || value.type === 'image-export') &&
        (value.status === undefined ||
          value.status === 'completed' ||
          value.status === 'partial' ||
          value.status === 'failed') &&
        (value.metadata === undefined || isHistoryMetadata(value.metadata))
      ) {
        return [
          {
            id: value.id,
            type: value.type,
            status: value.status ?? 'completed',
            toolId: value.toolId,
            label: value.label,
            createdAt: value.createdAt,
            ...(value.metadata ? { metadata: value.metadata } : {}),
          },
        ];
      }
      return [];
    });
    return { entries, error: null };
  } catch {
    return { entries: [], error: 'History could not be read on this device.' };
  }
}

export function readHistory(): HistoryEntry[] {
  return readHistoryState().entries;
}

export function recordHistory(
  entry: Omit<HistoryEntry, 'id' | 'createdAt' | 'status'> & { status?: HistoryStatus },
): HistoryWriteResult {
  const next: HistoryEntry = {
    ...entry,
    status: entry.status ?? 'completed',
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
