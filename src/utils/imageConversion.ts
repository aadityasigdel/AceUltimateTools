import type { SupportedFileFormat } from '../core/files/validation';

export type ImageOutputFormat = 'png' | 'jpeg' | 'webp';
export type ImageOptimizationPreset = 'web' | 'social-square' | 'social-landscape';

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
];

export const imageOutputMimeTypes: Record<ImageOutputFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export const imageOutputExtensions: Record<ImageOutputFormat, string> = {
  png: '.png',
  jpeg: '.jpg',
  webp: '.webp',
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
  return (
    new TextDecoder().decode(header.subarray(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(header.subarray(8, 12)) === 'WEBP'
  );
}
