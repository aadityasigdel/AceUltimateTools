import { describe, expect, it } from 'vitest';
import {
  fitImageWithinBounds,
  getImageOutputDimensions,
  getImageOutputFileName,
  imageInputFormats,
  imageOptimizationPresets,
  imageOutputSignature,
  removeBackgroundColor,
  traceImageToSvg,
} from '../../src/utils/imageConversion';

describe('image conversion helpers', () => {
  it('preserves source dimensions when no resize is requested', () => {
    expect(getImageOutputDimensions(1200, 800, '', '', true)).toEqual({
      width: 1200,
      height: 800,
    });
  });

  it('derives a locked dimension when only one side is entered', () => {
    expect(getImageOutputDimensions(1200, 800, '600', '', true)).toEqual({
      width: 600,
      height: 400,
    });
    expect(getImageOutputDimensions(1200, 800, '', '300', true)).toEqual({
      width: 450,
      height: 300,
    });
  });

  it('uses the width as the source of truth when both locked dimensions are entered', () => {
    expect(getImageOutputDimensions(1200, 800, '600', '500', true)).toEqual({
      width: 600,
      height: 400,
    });
  });

  it('allows independent dimensions when aspect ratio is unlocked', () => {
    expect(getImageOutputDimensions(1200, 800, '600', '500', false)).toEqual({
      width: 600,
      height: 500,
    });
    expect(getImageOutputDimensions(1200, 800, '600', '', false)).toEqual({
      width: 600,
      height: 800,
    });
  });

  it.each(['0', '-1', '1.5', 'Infinity', 'invalid'])(
    'rejects invalid resize dimension %s',
    (value) => {
      expect(() => getImageOutputDimensions(1200, 800, value, '', true)).toThrow(
        'Width must be a positive whole number of pixels.',
      );
    },
  );

  it('rejects invalid source dimensions', () => {
    expect(() => getImageOutputDimensions(0, 800, '', '', true)).toThrow(
      'The source image width is invalid.',
    );
  });

  it('fits optimization presets without upscaling or cropping', () => {
    expect(
      fitImageWithinBounds(2400, 1200, imageOptimizationPresets.web.width, imageOptimizationPresets.web.height),
    ).toEqual({ width: 1920, height: 960 });
    expect(
      fitImageWithinBounds(
        600,
        400,
        imageOptimizationPresets['social-square'].width,
        imageOptimizationPresets['social-square'].height,
      ),
    ).toEqual({ width: 600, height: 400 });
    expect(
      fitImageWithinBounds(
        900,
        1600,
        imageOptimizationPresets['social-landscape'].width,
        imageOptimizationPresets['social-landscape'].height,
      ),
    ).toEqual({ width: 354, height: 630 });
  });

  it('uses safe output extensions for supported formats', () => {
    expect(getImageOutputFileName('photo.jpeg', 'png')).toBe('photo.png');
    expect(getImageOutputFileName('photo.jpg', 'jpeg')).toBe('photo.jpg');
    expect(getImageOutputFileName('photo', 'webp')).toBe('photo.webp');
    expect(getImageOutputFileName('photo.png', 'svg')).toBe('photo.svg');
  });

  it('recognizes PNG, JPEG, WebP, SVG, and GIF signatures', () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff]);
    const webp = new Uint8Array(12);
    webp.set(new TextEncoder().encode('RIFF'));
    webp.set(new TextEncoder().encode('WEBP'), 8);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">');
    const gif = new TextEncoder().encode('GIF89a');

    expect(imageOutputSignature('png', png)).toBe(true);
    expect(imageOutputSignature('jpeg', jpeg)).toBe(true);
    expect(imageOutputSignature('webp', webp)).toBe(true);
    expect(imageOutputSignature('svg', svg)).toBe(true);
    expect(imageInputFormats.find((format) => format.extension === '.gif')?.matchesSignature(gif)).toBe(
      true,
    );
    expect(imageOutputSignature('png', jpeg)).toBe(false);
  });

  it('validates input signatures from bytes rather than extensions alone', () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(imageInputFormats.find((format) => format.extension === '.png')?.matchesSignature(png)).toBe(
      true,
    );
  });

  it('removes a chosen color while retaining dissimilar pixels and soft edges', () => {
    const pixels = new Uint8ClampedArray([
      255, 255, 255, 255,
      230, 230, 230, 255,
      20, 40, 90, 255,
    ]);

    removeBackgroundColor(pixels, '#ffffff', 20, 10);

    expect(pixels[3]).toBe(0);
    expect(pixels[7]).toBeGreaterThan(0);
    expect(pixels[7]).toBeLessThan(255);
    expect(pixels[11]).toBe(255);
  });

  it('rejects invalid background removal controls', () => {
    expect(() => removeBackgroundColor(new Uint8ClampedArray(4), 'white', 20, 10)).toThrow(
      'Choose a valid background color.',
    );
    expect(() => removeBackgroundColor(new Uint8ClampedArray(4), '#ffffff', 300, 10)).toThrow(
      'Background tolerance must be between 0 and 255.',
    );
  });

  it('traces opaque pixels into limited-palette SVG paths and preserves transparency', () => {
    const svg = traceImageToSvg(
      {
        width: 3,
        height: 1,
        data: new Uint8ClampedArray([
          255, 0, 0, 255,
          255, 0, 0, 128,
          0, 0, 0, 0,
        ]),
      },
      2,
    );

    expect(svg).toContain('width="3" height="1" viewBox="0 0 3 1"');
    expect(svg).toContain('fill="#ff0000"');
    expect(svg).toContain('fill-opacity="0.500"');
    expect(svg.match(/<path /g)).toHaveLength(2);
    expect(svg).not.toContain('<image');
  });

  it('rejects excessive vector trace dimensions and color counts', () => {
    const raster = { width: 1, height: 1, data: new Uint8ClampedArray([0, 0, 0, 255]) };
    expect(() => traceImageToSvg({ ...raster, width: 513 }, 2)).toThrow(
      'The vector trace dimensions or pixel data are invalid.',
    );
    expect(() => traceImageToSvg(raster, 33)).toThrow('Choose between 2 and 32 vector colors.');
  });
});
