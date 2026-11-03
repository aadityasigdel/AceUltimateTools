import { describe, expect, it } from 'vitest';
import {
  getCoverCrop,
  getCustomCollageDimensions,
  getCustomPreviewDimensions,
  getCollageDimensions,
  getCollagePlacements,
  MAX_IMAGE_CROP_ZOOM,
  panCoverFocus,
  type CollageStyle,
} from '../../src/tools/image-collage/collageLayout';

describe('collage layout helpers', () => {
  it.each([
    ['square', 1800, 1800],
    ['landscape', 1800, 1200],
    ['portrait', 1200, 1800],
  ] as const)('creates %s canvas dimensions', (aspect, width, height) => {
    expect(getCollageDimensions(aspect, 1800)).toEqual({ width, height });
  });

  it('accepts custom canvas dimensions and scales their preview proportionally', () => {
    expect(getCustomCollageDimensions(1600, 900)).toEqual({ width: 1600, height: 900 });
    expect(getCustomPreviewDimensions(1600, 900, 960)).toEqual({ width: 960, height: 540 });
    expect(getCustomPreviewDimensions(900, 1600, 960)).toEqual({ width: 540, height: 960 });
  });

  it('rejects custom canvas sizes outside dimension and pixel limits', () => {
    expect(() => getCustomCollageDimensions(99, 500)).toThrow('100 to 5,000');
    expect(() => getCustomCollageDimensions(5001, 100)).toThrow('100 to 5,000');
    expect(() => getCustomCollageDimensions(5000, 5000)).toThrow('20 megapixels');
    expect(() => getCustomCollageDimensions(100.5, 200)).toThrow('whole pixels');
  });

  it('moves the cover crop from the left edge through center to the right edge', () => {
    const left = getCoverCrop(200, 100, 100, 100, 0, 0.5);
    const center = getCoverCrop(200, 100, 100, 100);
    const right = getCoverCrop(200, 100, 100, 100, 1, 0.5);
    expect(left).toEqual({ sourceX: 0, sourceY: 0, sourceWidth: 100, sourceHeight: 100 });
    expect(center).toEqual({ sourceX: 50, sourceY: 0, sourceWidth: 100, sourceHeight: 100 });
    expect(right).toEqual({ sourceX: 100, sourceY: 0, sourceWidth: 100, sourceHeight: 100 });
  });

  it('rejects invalid image framing input', () => {
    expect(() => getCoverCrop(100, 100, 100, 100, 2, 0.5)).toThrow(
      'The image framing values are invalid.',
    );
    expect(() => getCoverCrop(100, 100, 100, 100, 0.5, 0.5, MAX_IMAGE_CROP_ZOOM + 1)).toThrow(
      'The image framing values are invalid.',
    );
  });

  it('zooms the cover crop and pans it within image bounds', () => {
    const zoomed = getCoverCrop(200, 100, 100, 100, 0.5, 0.5, 2);
    expect(zoomed).toEqual({ sourceX: 75, sourceY: 25, sourceWidth: 50, sourceHeight: 50 });
    expect(panCoverFocus(200, 100, 100, 100, 0.5, 0.5, 2, -1000, 1000)).toEqual({
      focusX: 1,
      focusY: 0,
    });
    expect(panCoverFocus(100, 200, 100, 100, 0.5, 0.5, 1, 50, -50)).toEqual({
      focusX: 0.5,
      focusY: 1,
    });
  });

  it.each(['grid', 'feature', 'masonry', 'filmstrip', 'polaroid'] as CollageStyle[])(
    'places each image within the canvas for the %s layout',
    (style) => {
      const placements = getCollagePlacements(13, style, 1800, 1200, 18);
      expect(placements).toHaveLength(13);
      for (const placement of placements) {
        expect(placement.x).toBeGreaterThanOrEqual(0);
        expect(placement.y).toBeGreaterThanOrEqual(0);
        expect(placement.width).toBeGreaterThan(0);
        expect(placement.height).toBeGreaterThan(0);
        expect(placement.x + placement.width).toBeLessThanOrEqual(1800);
        expect(placement.y + placement.height).toBeLessThanOrEqual(1200);
      }
    },
  );

  it('uses the entire canvas for a single featured image', () => {
    expect(getCollagePlacements(1, 'feature', 1200, 800, 16)).toEqual([
      { x: 0, y: 0, width: 1200, height: 800 },
    ]);
  });

  it('rejects invalid counts, dimensions, and gaps', () => {
    expect(() => getCollagePlacements(0, 'grid', 100, 100, 5)).toThrow(
      'Add at least one valid image to create a collage.',
    );
    expect(() => getCollagePlacements(2, 'grid', 100, 100, -1)).toThrow(
      'The collage layout dimensions are invalid.',
    );
    expect(() => getCollageDimensions('square', 0)).toThrow(
      'The collage size must be a positive whole number.',
    );
    expect(() => getCollagePlacements(500, 'grid', 100, 100, 10)).toThrow(
      'Too many images for this canvas and spacing.',
    );
  });
});
