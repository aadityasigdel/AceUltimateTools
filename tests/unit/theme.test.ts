import { beforeEach, describe, expect, it } from 'vitest';
import {
  isThemePreference,
  readThemePreference,
  themeStorageKey,
  writeThemePreference,
} from '../../src/utils/theme';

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

describe('theme preference', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage: new MemoryStorage() },
    });
  });

  it('defaults to midnight and persists valid choices', () => {
    expect(readThemePreference()).toEqual({ preference: 'midnight', error: null });
    expect(writeThemePreference('midnight')).toBe(true);
    expect(readThemePreference()).toEqual({ preference: 'midnight', error: null });
    expect(themeStorageKey()).toContain('theme');
  });

  it('accepts each available theme and rejects unknown values', () => {
    expect(['system', 'light', 'dark', 'midnight', 'forest', 'rose'].every(isThemePreference)).toBe(
      true,
    );
    expect(isThemePreference('neon')).toBe(false);
  });

  it('reports invalid saved values', () => {
    window.localStorage.setItem(themeStorageKey(), 'neon');
    expect(readThemePreference()).toEqual({
      preference: 'midnight',
      error: 'Saved theme preference could not be loaded.',
    });
  });

  it('reports storage access failures', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Storage disabled');
      },
    });

    expect(writeThemePreference('light')).toBe(false);
    expect(readThemePreference().error).toBe('Theme preference could not be read on this device.');
  });
});
