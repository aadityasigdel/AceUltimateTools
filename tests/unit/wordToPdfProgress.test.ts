import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { convertWordToPdf } from '../../src/utils/wordToPdf';

const mocks = vi.hoisted(() => ({
  convertToHtml: vi.fn(),
  html2pdf: vi.fn(),
}));

vi.mock('mammoth', () => ({
  default: { convertToHtml: mocks.convertToHtml },
}));

vi.mock('html2pdf.js', () => ({
  default: mocks.html2pdf,
}));

describe('Word-to-PDF processing stages', () => {
  let removeContainer: ReturnType<typeof vi.fn>;
  let outputPdf: ReturnType<typeof vi.fn>;
  let getCanvas: ReturnType<typeof vi.fn>;
  let documentHeight: number;

  beforeEach(() => {
    removeContainer = vi.fn();
    outputPdf = vi.fn().mockResolvedValue(new Blob(['%PDF-content'], { type: 'application/pdf' }));
    getCanvas = vi.fn().mockResolvedValue({ width: 100, height: 100 });
    documentHeight = 100;
    mocks.convertToHtml.mockResolvedValue({ value: '<p>Document</p>' });
    mocks.html2pdf.mockImplementation(() => {
      const worker = {
        set: vi.fn(),
        from: vi.fn(),
        toCanvas: vi.fn(() => ({ get: getCanvas })),
        outputPdf,
      };
      worker.set.mockReturnValue(worker);
      worker.from.mockReturnValue(worker);
      return worker;
    });

    vi.stubGlobal('document', {
      createElement: vi.fn(() => ({
        className: '',
        innerHTML: '',
        style: {},
        scrollHeight: documentHeight,
        remove: removeContainer,
      })),
      body: { appendChild: vi.fn() },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('reports the real conversion stages without claiming percentage progress', async () => {
    const stages: Array<{ stage: string }> = [];
    const file = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'document.docx');

    await convertWordToPdf(file, (progress) => stages.push(progress));

    expect(stages).toEqual([
      { stage: 'reading' },
      { stage: 'parsing' },
      { stage: 'generating-pdf' },
    ]);
    expect(stages.every((progress) => !('percent' in progress))).toBe(true);
    expect(removeContainer).toHaveBeenCalledOnce();
  });

  it('rejects documents that exceed the measured canvas-rendering dimension', async () => {
    documentHeight = 22_000;
    const file = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'document.docx');

    await expect(convertWordToPdf(file, vi.fn())).rejects.toThrow(
      'This document is too long to render reliably as a PDF in this browser.',
    );

    expect(mocks.html2pdf).not.toHaveBeenCalled();
    expect(removeContainer).toHaveBeenCalledOnce();
  });

  it('cleans up the temporary document when PDF generation fails', async () => {
    outputPdf.mockRejectedValue(new Error('PDF generation failed'));
    const stages: Array<{ stage: string }> = [];
    const file = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], 'document.docx');

    await expect(convertWordToPdf(file, (progress) => stages.push(progress))).rejects.toThrow(
      'PDF generation failed',
    );

    expect(stages).toEqual([
      { stage: 'reading' },
      { stage: 'parsing' },
      { stage: 'generating-pdf' },
    ]);
    expect(removeContainer).toHaveBeenCalledOnce();
  });
});
