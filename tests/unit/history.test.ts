import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearHistory,
  historyStorageKey,
  readHistory,
  recordHistory,
} from '../../src/utils/history';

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

describe('local history', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { localStorage: new MemoryStorage() },
    });
  });

  it('records metadata without file content', () => {
    recordHistory({ type: 'tool-used', toolId: 'image-editor', label: 'Opened image-editor' });
    expect(readHistory()).toHaveLength(1);
    expect(readHistory()[0].toolId).toBe('image-editor');
    expect(readHistory()[0]).not.toHaveProperty('content');
  });

  it('clears stored history', () => {
    recordHistory({ type: 'tool-used', toolId: 'word-to-pdf', label: 'Opened word-to-pdf' });
    clearHistory();
    expect(readHistory()).toEqual([]);
    expect(historyStorageKey()).toContain('history');
  });
});
