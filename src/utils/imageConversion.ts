import type { SupportedFileFormat } from '../core/files/validation';

export type ImageOutputFormat = 'png' | 'jpeg' | 'webp' | 'svg';
export type ImageOptimizationPreset = 'web' | 'social-square' | 'social-landscape';
export interface VectorRaster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

interface ColorBucket {
  red: number;
  green: number;
  blue: number;
  count: number;
}

export const imageOptimizationPresets: Record<
  ImageOptimizationPreset,
  { width: number; height: number; label: string }
> = {
  web: { width: 1920, height: 1920, label: 'Web — max 1920 × 1920 px' },
  'social-square': { width: 1080, height: 1080, label: 'Social square — max 1080 × 1080 px' },
  'social-landscape': {
    width: 1200,
    height: 630,
    label: 'Social landscape — max 1200 × 630 px',
  },
};

export const imageInputFormats: readonly SupportedFileFormat[] = [
  {
    extension: '.png',
    mimeTypes: ['image/png'],
    matchesSignature: (bytes) =>
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  {
    extension: '.jpg',
    mimeTypes: ['image/jpeg'],
    matchesSignature: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    extension: '.jpeg',
    mimeTypes: ['image/jpeg'],
    matchesSignature: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    extension: '.webp',
    mimeTypes: ['image/webp'],
    matchesSignature: (bytes) =>
      new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' &&
      new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP',
  },
  {
    extension: '.gif',
    mimeTypes: ['image/gif'],
    matchesSignature: (bytes) => {
      const signature = new TextDecoder().decode(bytes.subarray(0, 6));
      return signature === 'GIF87a' || signature === 'GIF89a';
    },
  },
];

export const imageOutputMimeTypes: Record<ImageOutputFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

export const imageOutputExtensions: Record<ImageOutputFormat, string> = {
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
  svg: '.svg',
};

export function getImageOutputDimensions(
  sourceWidth: number,
  sourceHeight: number,
  widthText: string,
  heightText: string,
  keepAspectRatio: boolean,
): { width: number; height: number } {
  if (!Number.isSafeInteger(sourceWidth) || sourceWidth < 1) {
    throw new Error('The source image width is invalid.');
  }
  if (!Number.isSafeInteger(sourceHeight) || sourceHeight < 1) {
    throw new Error('The source image height is invalid.');
  }

  const width = widthText.trim() === '' ? null : Number(widthText);
  const height = heightText.trim() === '' ? null : Number(heightText);
  for (const [label, value] of [
    ['Width', width],
    ['Height', height],
  ] as const) {
    if (value !== null && (!Number.isSafeInteger(value) || value < 1)) {
      throw new Error(`${label} must be a positive whole number of pixels.`);
    }
  }
  if (keepAspectRatio) {
    if (width !== null) {
      return { width, height: Math.max(1, Math.round((sourceHeight * width) / sourceWidth)) };
    }
    if (height !== null) {
      return {
        width: Math.max(1, Math.round((sourceWidth * height) / sourceHeight)),
        height,
      };
    }
    return { width: sourceWidth, height: sourceHeight };
  }
  return { width: width ?? sourceWidth, height: height ?? sourceHeight };
}

export function fitImageWithinBounds(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } {
  if (
    !Number.isSafeInteger(sourceWidth) ||
    !Number.isSafeInteger(sourceHeight) ||
    sourceWidth < 1 ||
    sourceHeight < 1
  ) {
    throw new Error('The source image dimensions are invalid.');
  }
  if (
    !Number.isSafeInteger(maxWidth) ||
    !Number.isSafeInteger(maxHeight) ||
    maxWidth < 1 ||
    maxHeight < 1
  ) {
    throw new Error('The optimization preset bounds are invalid.');
  }
  const scale = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight);
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
}

export function getImageOutputFileName(
  inputName: string,
  format: ImageOutputFormat,
): string {
  const lastDot = inputName.lastIndexOf('.');
  const stem = lastDot > 0 ? inputName.slice(0, lastDot) : inputName;
  return `${stem}${imageOutputExtensions[format]}`;
}

export function removeBackgroundColor(
  pixels: Uint8ClampedArray,
  color: string,
  tolerance: number,
  feather: number,
): void {
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color);
  if (!match) throw new Error('Choose a valid background color.');
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 255) {
    throw new Error('Background tolerance must be between 0 and 255.');
  }
  if (!Number.isFinite(feather) || feather < 0 || feather > 128) {
    throw new Error('Background edge softness must be between 0 and 128.');
  }
  if (pixels.length % 4 !== 0) throw new Error('The image pixel data is invalid.');

  const targetRed = Number.parseInt(match[1], 16);
  const targetGreen = Number.parseInt(match[2], 16);
  const targetBlue = Number.parseInt(match[3], 16);
  const start = Math.max(0, tolerance - feather);
  const end = tolerance + feather;

  for (let index = 0; index < pixels.length; index += 4) {
    const distance = Math.max(
      Math.abs(pixels[index] - targetRed),
      Math.abs(pixels[index + 1] - targetGreen),
      Math.abs(pixels[index + 2] - targetBlue),
    );
    if (distance >= end || pixels[index + 3] === 0) continue;

    const progress =
      end === start
        ? distance >= end
          ? 1
          : 0
        : Math.min(1, Math.max(0, (distance - start) / (end - start)));
    const smoothProgress = progress * progress * (3 - 2 * progress);
    pixels[index + 3] = Math.round(pixels[index + 3] * smoothProgress);
  }
}

function getColorRange(colors: ColorBucket[]): { channel: 'red' | 'green' | 'blue'; range: number } {
  let channel: 'red' | 'green' | 'blue' = 'red';
  let range = -1;
  for (const candidate of ['red', 'green', 'blue'] as const) {
    let min = 255;
    let max = 0;
    for (const color of colors) {
      min = Math.min(min, color[candidate]);
      max = Math.max(max, color[candidate]);
    }
    if (max - min > range) {
      channel = candidate;
      range = max - min;
    }
  }
  return { channel, range };
}

function makePalette(pixels: Uint8ClampedArray, maxColors: number): ColorBucket[] {
  const histogram = new Map<number, ColorBucket>();
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] === 0) continue;
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3);
    const bucket = histogram.get(key);
    if (bucket) {
      bucket.red += red;
      bucket.green += green;
      bucket.blue += blue;
      bucket.count += 1;
    } else {
      histogram.set(key, { red, green, blue, count: 1 });
    }
  }
  const colors = [...histogram.values()].map((bucket) => ({
    red: Math.round(bucket.red / bucket.count),
    green: Math.round(bucket.green / bucket.count),
    blue: Math.round(bucket.blue / bucket.count),
    count: bucket.count,
  }));
  if (colors.length === 0) return [];

  const boxes = [colors];
  while (boxes.length < maxColors) {
    let splitIndex = -1;
    let splitRange = 0;
    for (let index = 0; index < boxes.length; index += 1) {
      if (boxes[index].length < 2) continue;
      const { range } = getColorRange(boxes[index]);
      if (range > splitRange) {
        splitRange = range;
        splitIndex = index;
      }
    }
    if (splitIndex < 0) break;

    const box = boxes[splitIndex];
    const { channel } = getColorRange(box);
    box.sort((left, right) => left[channel] - right[channel]);
    const halfWeight = box.reduce((total, color) => total + color.count, 0) / 2;
    let weight = 0;
    let midpoint = 0;
    for (; midpoint < box.length - 1; midpoint += 1) {
      weight += box[midpoint].count;
      if (weight >= halfWeight) break;
    }
    boxes.splice(splitIndex, 1, box.slice(0, midpoint + 1), box.slice(midpoint + 1));
  }

  return boxes.map((box) => {
    const count = box.reduce((total, color) => total + color.count, 0);
    return {
      red: Math.round(box.reduce((total, color) => total + color.red * color.count, 0) / count),
      green: Math.round(box.reduce((total, color) => total + color.green * color.count, 0) / count),
      blue: Math.round(box.reduce((total, color) => total + color.blue * color.count, 0) / count),
      count,
    };
  });
}

export function traceImageToSvg(raster: VectorRaster, maxColors: number): string {
  const { width, height, data } = raster;
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < 1 ||
    height < 1 ||
    width * height > 512 * 512 ||
    data.length !== width * height * 4
  ) {
    throw new Error('The vector trace dimensions or pixel data are invalid.');
  }
  if (!Number.isSafeInteger(maxColors) || maxColors < 2 || maxColors > 32) {
    throw new Error('Choose between 2 and 32 vector colors.');
  }

  const palette = makePalette(data, maxColors);
  if (palette.length === 0) throw new Error('The image contains no visible pixels to trace.');
  const paths = palette.map(() => Array.from({ length: 9 }, () => ''));
  const hexColors = palette.map(
    ({ red, green, blue }) =>
      `#${[red, green, blue].map((value) => value.toString(16).padStart(2, '0')).join('')}`,
  );
  const nearestColors = new Uint8Array(width * height);

  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const offset = pixel * 4;
    if (data[offset + 3] === 0) continue;
    let nearest = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (let color = 0; color < palette.length; color += 1) {
      const differenceRed = data[offset] - palette[color].red;
      const differenceGreen = data[offset + 1] - palette[color].green;
      const differenceBlue = data[offset + 2] - palette[color].blue;
      const distance =
        differenceRed * differenceRed +
        differenceGreen * differenceGreen +
        differenceBlue * differenceBlue;
      if (distance < nearestDistance) {
        nearest = color;
        nearestDistance = distance;
      }
    }
    nearestColors[pixel] = nearest;
  }

  for (let y = 0; y < height; y += 1) {
    let runStart = -1;
    let runColor = -1;
    let runAlpha = -1;
    const finishRun = (end: number) => {
      if (runStart < 0) return;
      const runWidth = end - runStart;
      paths[runColor][runAlpha] += `M${runStart} ${y}h${runWidth}v1h-${runWidth}z`;
    };

    for (let x = 0; x <= width; x += 1) {
      const offset = (y * width + x) * 4;
      const alpha = x < width ? data[offset + 3] : 0;
      const color = alpha > 0 ? nearestColors[y * width + x] : -1;
      const alphaLevel = alpha > 0 ? Math.max(1, Math.round((alpha / 255) * 8)) : 0;
      if (color !== runColor || alphaLevel !== runAlpha) {
        finishRun(x);
        runStart = alpha > 0 ? x : -1;
        runColor = color;
        runAlpha = alphaLevel;
      }
    }
  }

  const shapes = paths.flatMap((alphaPaths, colorIndex) =>
    alphaPaths.flatMap((path, alphaLevel) =>
      path
        ? `<path fill="${hexColors[colorIndex]}"${alphaLevel < 8 ? ` fill-opacity="${(alphaLevel / 8).toFixed(3)}"` : ''} d="${path}"/>`
        : [],
    ),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><title>Pixel-traced vector image</title>${shapes.join('')}</svg>`;
}

export function imageOutputSignature(
  format: ImageOutputFormat,
  header: Uint8Array,
): boolean {
  if (format === 'png') {
    return (
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a
    );
  }
  if (format === 'jpeg') {
    return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (format === 'svg') {
    return new TextDecoder().decode(header).includes('<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return (
    new TextDecoder().decode(header.subarray(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(header.subarray(8, 12)) === 'WEBP'
  );
}
