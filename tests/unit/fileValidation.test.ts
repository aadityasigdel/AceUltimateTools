import { describe, expect, it, vi } from 'vitest';
import {
  formatFileSize,
  validateFile,
  type SupportedFileFormat,
} from '../../src/core/files/validation';

const pngSignature = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const docxSignature = Uint8Array.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
const formats: SupportedFileFormat[] = [
  {
    extension: '.png',
    mimeTypes: ['image/png'],
    matchesSignature: (bytes) => pngSignature.every((byte, index) => bytes[index] === byte),
  },
  {
    extension: '.docx',
    mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    matchesSignature: (bytes) =>
      bytes[0] === docxSignature[0] &&
      bytes[1] === docxSignature[1] &&
      bytes[2] === docxSignature[2] &&
      bytes[3] === docxSignature[3],
  },
];

function makeFile(name: string, bytes: Uint8Array, type: string): File {
  return new File([bytes], name, { type });
}

describe('shared input file validation', () => {
  it('accepts supported content with matching metadata', async () => {
    const result = await validateFile(makeFile('small.png', pngSignature, 'image/png'), {
      formats,
    });

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.metadata).toMatchObject({
        name: 'small.png',
        type: 'image/png',
        extension: '.png',
      });
    }
  });

  it('accepts an unspecified browser MIME type when extension and signature match', async () => {
    const result = await validateFile(makeFile('small.png', pngSignature, ''), { formats });

    expect(result.valid).toBe(true);
  });

  it('rejects empty files', async () => {
    const result = await validateFile(new File([], 'empty.png', { type: 'image/png' }), {
      formats,
    });

    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.issues.map((issue) => issue.code)).toContain('empty');
  });

  it('rejects unsupported extensions, including legacy DOC', async () => {
    const result = await validateFile(makeFile('legacy.doc', docxSignature, 'application/msword'), {
      formats,
    });

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.issues.map((issue) => issue.code)).toContain('unsupported-extension');
      expect(result.issues.map((issue) => issue.code)).not.toContain('invalid-signature');
      expect(result.issues[0]?.message).toContain('.doc extension is not supported');
    }
  });

  it('rejects MIME and extension mismatches', async () => {
    const result = await validateFile(makeFile('misnamed.png', pngSignature, 'image/jpeg'), {
      formats,
    });

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.issues.map((issue) => issue.code)).toContain('mime-mismatch');
      expect(result.issues[0]?.message).toContain('does not match .png');
    }
  });

  it('rejects suspicious content and does not treat the extension as proof', async () => {
    const result = await validateFile(
      makeFile('not-an-image.png', Uint8Array.from([1, 2, 3, 4]), 'image/png'),
      { formats },
    );

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.issues.map((issue) => issue.code)).toContain('invalid-signature');
      expect(result.issues[0]?.message).toContain('signature for .png');
    }
  });

  it('enforces a caller-provided size limit without reading file contents', async () => {
    const file = makeFile('large.png', pngSignature, 'image/png');
    const slice = vi.spyOn(file, 'slice');
    const result = await validateFile(file, { formats, maxBytes: 4 });

    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.issues.map((issue) => issue.code)).toContain('too-large');
    expect(slice).not.toHaveBeenCalled();
  });

  it('reads only a small signature sample rather than the whole file', async () => {
    const file = makeFile('small.png', pngSignature, 'image/png');
    const slice = vi.spyOn(file, 'slice');

    await validateFile(file, { formats });

    expect(slice).toHaveBeenCalledWith(0, 16);
  });

  it('reports files that cannot be read', async () => {
    const file = makeFile('unreadable.png', pngSignature, 'image/png');
    vi.spyOn(file, 'slice').mockImplementation(() => {
      throw new Error('read failed');
    });
    const result = await validateFile(file, { formats });

    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.issues.map((issue) => issue.code)).toContain('unreadable');
  });

  it('formats file metadata sizes for display', async () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(1024 * 1024)).toBe('1.0 MB');
    expect(formatFileSize(1024 * 1024 * 1024)).toBe('1.0 GB');
  });
});
