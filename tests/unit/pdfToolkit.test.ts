import { describe, expect, it } from 'vitest';
import { parsePageOrder, parsePageRanges } from '../../src/utils/pdfToolkit';

describe('parsePageRanges', () => {
  it('converts single pages and ranges to zero-based indices', () => {
    expect(parsePageRanges('1, 3-5', 6)).toEqual([0, 2, 3, 4]);
  });

  it('removes duplicate pages while preserving the entered order', () => {
    expect(parsePageRanges('3, 1-3', 4)).toEqual([2, 0, 1]);
  });

  it.each(['', '1,,2', '0', '1-0', '4-6', '1;2'])(
    'rejects malformed or out-of-range selection %j',
    (value) => {
      expect(() => parsePageRanges(value, 5)).toThrow();
    },
  );
});

describe('parsePageOrder', () => {
  it('accepts a complete page permutation', () => {
    expect(parsePageOrder('3, 1, 2', 3)).toEqual([2, 0, 1]);
  });

  it.each(['1, 1, 3', '1, 2', '0, 1, 2', '1, 2, 4', '1, x, 3'])(
    'rejects an invalid page order %j',
    (value) => {
      expect(() => parsePageOrder(value, 3)).toThrow();
    },
  );
});
