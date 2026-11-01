import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearHistory,
  historyStorageKey,
  readHistory,
  readHistoryState,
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
    const result = recordHistory({
      type: 'conversion',
      toolId: 'image-converter',
      label: 'Converted 2 images',
      status: 'partial',
      metadata: { format: 'webp', inputCount: 3, outputCount: 2 },
    });
    expect(readHistory()).toHaveLength(1);
    expect(result.entry.status).toBe('partial');
    expect(readHistory()[0].toolId).toBe('image-converter');
    expect(readHistory()[0].metadata).toEqual({ format: 'webp', inputCount: 3, outputCount: 2 });
    expect(readHistory()[0]).not.toHaveProperty('content');
  });

  it('reads legacy history without a status as completed', () => {
    window.localStorage.setItem(
      historyStorageKey(),
      JSON.stringify([
        {
          id: 'legacy',
          type: 'tool-used',
          toolId: 'image-editor',
          label: 'Opened Image Editor',
          createdAt: '2026-10-31T12:00:00.000Z',
        },
      ]),
    );
    expect(readHistory()[0].status).toBe('completed');
  });

  it('rejects unsupported metadata values', () => {
    window.localStorage.setItem(
      historyStorageKey(),
      JSON.stringify([
        {
          id: 'invalid-metadata',
          type: 'conversion',
          status: 'completed',
          toolId: 'image-converter',
          label: 'Converted images',
          createdAt: '2026-10-31T12:00:00.000Z',
          metadata: { fileName: { private: true } },
        },
      ]),
    );
    expect(readHistory()).toEqual([]);
  });

  it('clears stored history', () => {
    recordHistory({ type: 'tool-used', toolId: 'word-to-pdf', label: 'Opened word-to-pdf' });
    expect(clearHistory()).toBe(true);
    expect(readHistory()).toEqual([]);
    expect(historyStorageKey()).toContain('history');
  });

  it('reports malformed history so the interface can offer recovery', () => {
    window.localStorage.setItem(historyStorageKey(), '{invalid json');
    expect(readHistoryState()).toEqual({
      entries: [],
      error: 'History could not be read on this device.',
    });
  });

  it('reports when history cannot be cleared', () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Storage disabled');
      },
    });
    expect(clearHistory()).toBe(false);
  });

  it('does not overwrite unreadable history', () => {
    window.localStorage.setItem(historyStorageKey(), '{invalid json');
    expect(
      recordHistory({ type: 'tool-used', toolId: 'image-editor', label: 'Opened image-editor' })
        .error,
    ).toBe('History could not be read on this device.');
    expect(window.localStorage.getItem(historyStorageKey())).toBe('{invalid json');
  });

  it('reports history write failures', () => {
    window.localStorage.setItem = () => {
      throw new Error('Storage disabled');
    };
    expect(
      recordHistory({ type: 'tool-used', toolId: 'image-editor', label: 'Opened image-editor' })
        .error,
    ).toBe('History could not be saved on this device.');
  });
});
