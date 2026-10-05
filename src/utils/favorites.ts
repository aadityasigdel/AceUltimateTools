const STORAGE_KEY = 'ultimate-web-tools:favorites';

export interface FavoriteIdsResult {
  ids: string[];
  error: string | null;
}

export function readFavoriteIds(): FavoriteIdsResult {
  if (typeof window === 'undefined') return { ids: [], error: null };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ids: [], error: null };
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every((id) => typeof id === 'string')) {
      return { ids: [], error: 'Saved favorites could not be loaded from this device.' };
    }
    return { ids: parsed, error: null };
  } catch {
    return { ids: [], error: 'Saved favorites could not be loaded from this device.' };
  }
}

export function writeFavoriteIds(ids: string[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}

export function favoritesStorageKey(): string {
  return STORAGE_KEY;
}
