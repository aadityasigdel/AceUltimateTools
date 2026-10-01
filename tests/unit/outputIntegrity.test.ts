import { describe, expect, it } from 'vitest';
import { validateOutputBlob } from '../../src/core/files/integrity';

const pdfRules = {
  expectedMimeType: 'application/pdf',
  signature: (header: Uint8Array, tail: Uint8Array) =>
    new TextDecoder().decode(header.subarray(0, 5)) === '%PDF-' &&
    new TextDecoder().decode(tail).includes('%%EOF'),
};

const pngRules = {
  expectedMimeType: 'image/png',
  signature: (header: Uint8Array) =>
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a,
};

describe('generated file integrity checks', () => {
  it('accepts a PDF with the expected MIME type, header, and EOF marker', async () => {
    const result = await validateOutputBlob(
      new Blob(['%PDF-1.7\nsmall fixture\n%%EOF'], { type: 'application/pdf' }),
      pdfRules,
    );

    expect(result).toEqual({ valid: true });
  });

  it('rejects empty PDF output', async () => {
    const result = await validateOutputBlob(new Blob([], { type: 'application/pdf' }), pdfRules);

    expect(result).toEqual({ valid: false, message: 'The generated file is empty.' });
  });

  it('rejects an incorrect MIME type', async () => {
    const result = await validateOutputBlob(
      new Blob(['%PDF-1.7\n%%EOF'], { type: 'text/plain' }),
      pdfRules,
    );

    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.message).toContain('expected application/pdf');
  });

  it('rejects invalid or incomplete PDF signatures', async () => {
    const result = await validateOutputBlob(
      new Blob(['not a PDF'], { type: 'application/pdf' }),
      pdfRules,
    );

    expect(result).toEqual({
      valid: false,
      message: 'The generated file does not have the expected file signature.',
    });
  });

  it('accepts a PNG image output matching its requested format', async () => {
    const result = await validateOutputBlob(
      new Blob([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], {
        type: 'image/png',
      }),
      pngRules,
    );

    expect(result).toEqual({ valid: true });
  });

  it('rejects an image export MIME mismatch or invalid image signature', async () => {
    const wrongMime = await validateOutputBlob(
      new Blob(['not an image'], { type: 'image/jpeg' }),
      pngRules,
    );
    const wrongSignature = await validateOutputBlob(
      new Blob(['not a PNG'], { type: 'image/png' }),
      pngRules,
    );

    expect(wrongMime.valid).toBe(false);
    expect(wrongSignature.valid).toBe(false);
  });
});
