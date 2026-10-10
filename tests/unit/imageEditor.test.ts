import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  filterString,
  getRotatedDimensions,
  outputFileName,
} from '../../src/utils/imageEditor';

describe('image editor helpers', () => {
  it('creates a full-image initial crop', () => {
    expect(createInitialState(800, 600).crop).toEqual({ x: 0, y: 0, width: 800, height: 600 });
  });

  it('swaps dimensions for quarter turns', () => {
    expect(getRotatedDimensions(800, 600, 90)).toEqual({ width: 600, height: 800 });
  });

  it('creates a filter string and output name', () => {
    expect(
      filterString({ brightness: 100, contrast: 100, saturation: 100, grayscale: 0, sepia: 0 }),
    ).toContain('brightness(100%)');
    expect(outputFileName('photo.jpeg', 'webp')).toBe('photo.webp');
  });
});
