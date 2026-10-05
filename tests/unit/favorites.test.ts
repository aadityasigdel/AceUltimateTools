import { beforeEach, describe, expect, it } from 'vitest';
import { favoritesStorageKey, readFavoriteIds, writeFavoriteIds } from '../../src/utils/favorites';

class MemoryStorage implements Storage {
  private values = new Map<string, string>();
  get length() {
    return this.values.size;
  }
  clear() {
    this.values.clear();
  }
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  key(index: number) {
    return Array.from(this.values.keys())[index] ?? null;
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe('local favorites', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage: new MemoryStorage() },
    });
  });

  it('stores and reads favorite tool IDs only', () => {
    expect(writeFavoriteIds(['image-editor', 'word-to-pdf'])).toBe(true);
    expect(readFavoriteIds()).toEqual({
      ids: ['image-editor', 'word-to-pdf'],
      error: null,
    });
    expect(window.localStorage.getItem(favoritesStorageKey())).not.toContain('file');
  });

  it('reports malformed saved data instead of hiding the issue', () => {
    window.localStorage.setItem(favoritesStorageKey(), '{"invalid":true}');
    expect(readFavoriteIds()).toEqual({
      ids: [],
      error: 'Saved favorites could not be loaded from this device.',
    });
  });

  it('reports when local storage is unavailable', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Storage disabled');
      },
    });

    expect(writeFavoriteIds(['image-editor'])).toBe(false);
    expect(readFavoriteIds().error).toBe('Saved favorites could not be loaded from this device.');
  });
});
