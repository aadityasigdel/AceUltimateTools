import { expect, test } from '@playwright/test';
import JSZip from 'jszip';
import { createFormattingDocx } from '../fixtures/docxFormatting';

async function createDocx(text: string): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
  );
  zip.file(
    'word/document.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      `<w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p><w:sectPr/></w:body></w:document>`,
  );
  return Buffer.from(await zip.generateAsync({ type: 'uint8array' }));
}

test('converts valid DOCX files, isolates failures, and packages successful PDFs', async ({
  page,
}) => {
  await page.goto('/tools/word-to-pdf');
  await page.locator('input[type="file"]').setInputFiles([
    {
      name: 'valid.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: await createDocx('Offline conversion smoke test'),
    },
    {
      name: 'broken.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from('not a valid docx archive'),
    },
    {
      name: 'malformed.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]),
    },
    {
      name: 'legacy.doc',
      mimeType: 'application/msword',
      buffer: Buffer.from('legacy Word document'),
    },
  ]);

  const validFile = page.getByRole('listitem').filter({ hasText: 'valid.docx' });
  const brokenFile = page.getByRole('listitem').filter({ hasText: 'broken.docx' });
  const malformedFile = page.getByRole('listitem').filter({ hasText: 'malformed.docx' });
  const legacyFile = page.getByRole('listitem').filter({ hasText: 'legacy.doc' });
  await expect(validFile).toContainText('B');
  await expect(validFile).toContainText('Ready to convert');
  await expect(brokenFile).toContainText('contents do not match the supported signature');
  await expect(malformedFile).toContainText('Ready to convert');
  await expect(legacyFile).toContainText('extension is not supported');
  await page.getByRole('button', { name: 'Convert files' }).click();
  await expect(validFile).toContainText('Conversion complete', { timeout: 30_000 });
  await expect(brokenFile.getByRole('button', { name: 'Retry broken.docx' })).toHaveCount(0);
  await expect(malformedFile.getByRole('button', { name: 'Retry malformed.docx' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('.toast-error')).toContainText(
    'Processing finished: 1 completed, 1 failed.',
  );
  await expect(validFile.getByRole('progressbar')).toHaveCount(0);
  await expect(malformedFile.getByRole('progressbar')).toHaveCount(0);

  const pdfDownloadPromise = page.waitForEvent('download');
  await validFile.getByRole('button', { name: 'Download valid.pdf' }).click();
  const pdfDownload = await pdfDownloadPromise;
  expect(pdfDownload.suggestedFilename()).toBe('valid.pdf');
  const pdfStream = await pdfDownload.createReadStream();
  if (!pdfStream) throw new Error('The PDF download stream was unavailable.');
  const pdfChunks: Buffer[] = [];
  for await (const chunk of pdfStream) pdfChunks.push(Buffer.from(chunk));
  const pdf = Buffer.concat(pdfChunks);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.toString('latin1')).toContain('/Subtype /Image');

  const zipDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download ZIP' }).click();
  const zipDownload = await zipDownloadPromise;
  expect(zipDownload.suggestedFilename()).toBe('ultimate-web-tools-pdfs.zip');
  const zipStream = await zipDownload.createReadStream();
  if (!zipStream) throw new Error('The ZIP download stream was unavailable.');
  const zipChunks: Buffer[] = [];
  for await (const chunk of zipStream) zipChunks.push(Buffer.from(chunk));
  const archive = await JSZip.loadAsync(Buffer.concat(zipChunks));
  expect(Object.keys(archive.files)).toContain('valid.pdf');
  expect(Object.keys(archive.files)).not.toContain('broken.pdf');
  expect(Object.keys(archive.files)).not.toContain('malformed.pdf');
  expect(Object.keys(archive.files)).not.toContain('legacy.pdf');
});

test('converts a DOCX containing the tested basic-formatting profile', async ({ page }) => {
  await page.addInitScript(() => {
    const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    const pageSamples: Array<{ width: number; height: number; nonWhitePixels: number }> = [];
    Object.defineProperty(window, '__formattedPdfPageSamples', { value: pageSamples });
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (this.width > 500 && this.height > 500) {
        const pixels = this.getContext('2d')?.getImageData(0, 0, this.width, this.height).data;
        if (pixels) {
          let nonWhitePixels = 0;
          for (let index = 0; index < pixels.length; index += 32) {
            if (
              pixels[index + 3] > 0 &&
              (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245)
            ) {
              nonWhitePixels += 1;
            }
          }
          pageSamples.push({ width: this.width, height: this.height, nonWhitePixels });
        }
      }
      return originalToDataURL.apply(this, args);
    };
  });
  await page.goto('/tools/word-to-pdf');
  await expect(page.getByRole('heading', { name: 'Word to PDF', level: 1 })).toBeVisible();
  await expect(
    page.getByText(/Basic text styling, headings, lists, tables, and hyperlinks/),
  ).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'formatting-profile.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(await createFormattingDocx()),
  });

  const row = page.getByRole('listitem').filter({ hasText: 'formatting-profile.docx' });
  await expect(row).toContainText('Ready to convert');
  await page.getByRole('button', { name: 'Convert files' }).click();
  await expect(row).toContainText('Conversion complete', { timeout: 30_000 });

  const downloadPromise = page.waitForEvent('download');
  await row.getByRole('button', { name: 'Download formatting-profile.pdf' }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The formatting-profile PDF stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const pdf = Buffer.concat(chunks);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.toString('latin1')).toContain('/Subtype /Image');
  const pageSamples = await page.evaluate(
    () =>
      (
        window as Window & {
          __formattedPdfPageSamples: Array<{
            width: number;
            height: number;
            nonWhitePixels: number;
          }>;
        }
      ).__formattedPdfPageSamples,
  );
  expect(pageSamples).toHaveLength(1);
  expect(pageSamples[0].nonWhitePixels).toBeGreaterThan(0);
});

test('renders overflowing DOCX content across multiple PDF pages', async ({ page }) => {
  await page.addInitScript(() => {
    const originalDrawImage = CanvasRenderingContext2D.prototype.drawImage;
    const samples: Array<{ pageIndex: number; hash: number; nonWhitePixels: number }> = [];
    let pageCount = 0;
    Object.defineProperty(window, '__pdfPageSamples', { value: samples });
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      if (source instanceof HTMLCanvasElement && source.height > 5000 && args.length === 8) {
        const pageIndex = pageCount++;
        if ([0, 1, 10].includes(pageIndex)) {
          const sourceY = Number(args[1]);
          const sourceHeight = Math.min(Number(args[3]), source.height - sourceY);
          const pixels = source
            .getContext('2d')
            ?.getImageData(0, sourceY, source.width, sourceHeight).data;
          if (pixels) {
            let hash = 2166136261;
            let nonWhitePixels = 0;
            for (let index = 0; index < pixels.length; index += 32) {
              const red = pixels[index];
              const green = pixels[index + 1];
              const blue = pixels[index + 2];
              const alpha = pixels[index + 3];
              if (alpha > 0 && (red < 245 || green < 245 || blue < 245)) nonWhitePixels += 1;
              hash = Math.imul(hash ^ red ^ green ^ blue ^ alpha, 16777619);
            }
            samples.push({ pageIndex, hash: hash >>> 0, nonWhitePixels });
          }
        }
      }
      return originalDrawImage.call(this, source, ...args);
    };
  });
  await page.goto('/tools/word-to-pdf');
  const longText = Array.from(
    { length: 1000 },
    (_, index) =>
      `paragraph${index} contains representative text that wraps across a document page`,
  ).join(' ');
  const input = await createDocx(longText);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'many-pages.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: input,
  });
  const row = page.getByRole('listitem').filter({ hasText: 'many-pages.docx' });
  await expect(row).toContainText('Ready to convert');
  await page.getByRole('button', { name: 'Convert files' }).click();
  await expect(row).toContainText('Conversion complete', { timeout: 60_000 });

  const downloadPromise = page.waitForEvent('download');
  await row.getByRole('button', { name: 'Download many-pages.pdf' }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The multi-page PDF download stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const pdf = Buffer.concat(chunks).toString('latin1');
  const pages = (pdf.match(/\/Type\s*\/Page\b/g) ?? []).length;
  expect(pages).toBeGreaterThan(1);
  expect(pdf).toContain('/Subtype /Image');
  const samples = await page.evaluate(() => {
    const control = window as Window & {
      __pdfPageSamples: Array<{ pageIndex: number; hash: number; nonWhitePixels: number }>;
    };
    return control.__pdfPageSamples;
  });
  expect(samples.length).toBeGreaterThan(2);
  expect(samples.every((sample) => sample.nonWhitePixels > 0)).toBe(true);
  expect(new Set(samples.map((sample) => sample.hash)).size).toBeGreaterThan(2);
});

test('rejects DOCX output exceeding the reliable canvas dimension', async ({ page }) => {
  await page.goto('/tools/word-to-pdf');
  const longText = Array.from(
    { length: 4000 },
    (_, index) =>
      `paragraph${index} contains representative text that wraps across a document page`,
  ).join(' ');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'oversized-render.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await createDocx(longText),
  });
  const row = page.getByRole('listitem').filter({ hasText: 'oversized-render.docx' });
  await page.getByRole('button', { name: 'Convert files' }).click();
  await expect(row).toContainText(
    'This document is too long to render reliably as a PDF in this browser.',
    { timeout: 30_000 },
  );
  await expect(row.getByRole('button', { name: 'Download oversized-render.pdf' })).toHaveCount(0);
  await expect(row.getByRole('progressbar')).toHaveCount(0);
});

test('reports PDF canvas failures without false success and recovers on retry', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    let fail = true;
    Object.defineProperty(window, '__setPdfCanvasFailure', {
      value: (shouldFail: boolean) => {
        fail = shouldFail;
      },
    });
    HTMLCanvasElement.prototype.toDataURL = function (...args) {
      if (fail) throw new Error('PDF canvas export failed.');
      return originalToDataURL.apply(this, args);
    };
  });
  await page.goto('/tools/word-to-pdf');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'recoverable.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await createDocx('Recoverable PDF conversion'),
  });
  const row = page.getByRole('listitem').filter({ hasText: 'recoverable.docx' });
  await page.getByRole('button', { name: 'Convert files' }).click();
  await expect(row).toContainText('PDF canvas export failed.', { timeout: 30_000 });
  await expect(row.getByRole('button', { name: 'Download recoverable.pdf' })).toHaveCount(0);
  await expect(row.getByRole('progressbar')).toHaveCount(0);

  await page.evaluate(() => {
    const control = window as Window & { __setPdfCanvasFailure: (shouldFail: boolean) => void };
    control.__setPdfCanvasFailure(false);
  });
  await row.getByRole('button', { name: 'Retry recoverable.docx' }).click();
  await expect(row).toContainText('Conversion complete', { timeout: 30_000 });
  await expect(row.getByRole('button', { name: 'Download recoverable.pdf' })).toBeVisible();
});

test('removes selected files, clears the selection, and accepts a new selection', async ({
  page,
}) => {
  await page.goto('/tools/word-to-pdf');
  await page.locator('input[type="file"]').setInputFiles([
    {
      name: 'first.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: await createDocx('First document'),
    },
    {
      name: 'second.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: await createDocx('Second document'),
    },
    {
      name: 'unsupported.doc',
      mimeType: 'application/msword',
      buffer: Buffer.from('unsupported document'),
    },
  ]);

  const firstFile = page.getByRole('listitem').filter({ hasText: 'first.docx' });
  const secondFile = page.getByRole('listitem').filter({ hasText: 'second.docx' });
  const rejectedFile = page.getByRole('listitem').filter({ hasText: 'unsupported.doc' });
  await expect(firstFile).toContainText('Ready to convert');
  await expect(secondFile).toContainText('Ready to convert');
  await expect(rejectedFile).toContainText('extension is not supported');

  await rejectedFile.getByRole('button', { name: 'Remove unsupported.doc' }).click();
  await expect(rejectedFile).toHaveCount(0);
  await expect(firstFile).toBeVisible();
  await expect(secondFile).toBeVisible();

  await firstFile.getByRole('button', { name: 'Remove first.docx' }).click();
  await expect(firstFile).toHaveCount(0);
  await expect(secondFile).toBeVisible();
  await page.getByRole('button', { name: 'Convert files' }).click();
  await expect(secondFile).toContainText('Conversion complete', { timeout: 30_000 });

  await page.getByRole('button', { name: 'Clear selection' }).click();
  await page
    .getByRole('dialog', { name: 'Clear the conversion queue?' })
    .getByRole('button', { name: 'Clear selection' })
    .click();
  await expect(page.getByRole('heading', { name: 'Conversion queue' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear selection' })).toHaveCount(0);

  await page.locator('input[type="file"]').setInputFiles({
    name: 'after-clear.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await createDocx('Added after clearing'),
  });
  await expect(page.getByRole('listitem').filter({ hasText: 'after-clear.docx' })).toContainText(
    'Ready to convert',
  );
});

test('locks file management during conversion and shows indeterminate stage progress', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const originalArrayBuffer = File.prototype.arrayBuffer;
    let releaseRead: (() => void) | undefined;
    const readGate = new Promise<void>((resolve) => {
      releaseRead = resolve;
    });
    Object.defineProperty(window, '__releaseDocxRead', {
      value: () => {
        if (releaseRead) releaseRead();
      },
    });
    File.prototype.arrayBuffer = function () {
      if (this.name !== 'active.docx') return originalArrayBuffer.call(this);
      return readGate.then(() => originalArrayBuffer.call(this));
    };
  });
  await page.goto('/tools/word-to-pdf');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'active.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await createDocx('Active conversion'),
  });

  const activeFile = page.getByRole('listitem').filter({ hasText: 'active.docx' });
  await expect(activeFile).toContainText('Ready to convert');
  await page.getByRole('button', { name: 'Convert files' }).click();

  const readingProgress = activeFile.getByRole('progressbar', {
    name: 'active.docx: Reading DOCX file',
  });
  await expect(readingProgress).toBeVisible();
  await expect(readingProgress).not.toHaveAttribute('aria-valuenow');
  await expect(activeFile.getByRole('button', { name: 'Remove active.docx' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Clear selection' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Choose files' })).toBeDisabled();

  await page.evaluate(() => {
    const controls = window as Window & { __releaseDocxRead: () => void };
    controls.__releaseDocxRead();
  });

  await expect(activeFile).toContainText('Conversion complete', { timeout: 30_000 });
  await expect(activeFile.getByRole('progressbar')).toHaveCount(0);
  await expect(page.locator('.toast-success')).toContainText(
    'Processing finished: 1 completed, 0 failed.',
  );

  await page.locator('input[type="file"]').setInputFiles({
    name: 'next-batch.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await createDocx('Next batch'),
  });
  const nextBatchFile = page.getByRole('listitem').filter({ hasText: 'next-batch.docx' });
  await expect(nextBatchFile).toContainText('Ready to convert');
  await page.getByRole('button', { name: 'Convert files' }).click();
  await expect(nextBatchFile).toContainText('Conversion complete', { timeout: 30_000 });
  await expect(nextBatchFile.getByRole('progressbar')).toHaveCount(0);
});

test('rejects image metadata and content mismatches before preview', async ({ page }) => {
  await page.goto('/tools/image-editor');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'misnamed.png',
    mimeType: 'image/jpeg',
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  });

  await expect(
    page.locator('.toast-error').filter({ hasText: /browser-reported MIME type does not match/i }),
  ).toBeVisible();
  await expect(page.locator('canvas[aria-label="Preview of misnamed.png"]')).toHaveCount(0);
});

test('rejects image bytes that do not match the supported file signature', async ({ page }) => {
  await page.goto('/tools/image-editor');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'not-an-image.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a PNG image'),
  });

  await expect(
    page.locator('.toast-error').filter({ hasText: /signature for \.png/i }),
  ).toBeVisible();
  await expect(page.locator('canvas[aria-label="Preview of not-an-image.png"]')).toHaveCount(0);
});

test('loads a supported GIF and releases its preview URL when replaced', async ({ page }) => {
  await page.addInitScript(() => {
    const stats = { active: new Set<string>(), created: 0, revoked: 0 };
    Object.defineProperty(window, '__objectUrlStats', { value: stats });
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      stats.active.add(url);
      stats.created += 1;
      return url;
    };
    URL.revokeObjectURL = (url) => {
      stats.active.delete(url);
      stats.revoked += 1;
      return revoke(url);
    };
  });
  await page.goto('/tools/image-editor');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'one-pixel.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from('R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=', 'base64'),
  });
  await expect(page.locator('canvas[aria-label="Preview of one-pixel.gif"]')).toBeVisible();
  await expect(page.locator('canvas[aria-label="Preview of one-pixel.gif"]')).toHaveAttribute(
    'width',
    '1',
  );
  await expect
    .poll(() =>
      page.evaluate(() => {
        const stats = window as Window & {
          __objectUrlStats: { active: Set<string>; created: number; revoked: number };
        };
        return stats.__objectUrlStats.active.size;
      }),
    )
    .toBe(1);

  await page.getByRole('button', { name: 'Choose another image' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const stats = window as Window & {
          __objectUrlStats: { active: Set<string>; created: number; revoked: number };
        };
        return stats.__objectUrlStats.active.size;
      }),
    )
    .toBe(0);

  const pngDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.fillRect(0, 0, 2, 1);
    return canvas.toDataURL('image/png');
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: 'replacement.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pngDataUrl.split(',')[1], 'base64'),
  });
  await expect(page.locator('canvas[aria-label="Preview of replacement.png"]')).toBeVisible();
});

test('recovers from image export failure and releases the temporary canvas', async ({ page }) => {
  await page.addInitScript(() => {
    const originalToBlob = HTMLCanvasElement.prototype.toBlob;
    let fail = true;
    Object.defineProperty(window, '__imageExportStats', {
      value: {
        canvas: null as HTMLCanvasElement | null,
        setFailure: (shouldFail: boolean) => {
          fail = shouldFail;
        },
      },
    });
    HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
      if (fail) {
        const stats = window as Window & {
          __imageExportStats: { canvas: HTMLCanvasElement | null };
        };
        stats.__imageExportStats.canvas = this;
        callback(null);
        return;
      }
      return originalToBlob.call(this, callback, ...args);
    };
  });
  await page.goto('/tools/image-editor');
  const pngDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.fillRect(0, 0, 2, 1);
    return canvas.toDataURL('image/png');
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: 'recoverable.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pngDataUrl.split(',')[1], 'base64'),
  });
  await expect(page.locator('canvas[aria-label="Preview of recoverable.png"]')).toBeVisible();
  await page.getByRole('button', { name: 'Export image' }).click();
  await expect(page.locator('.toast-error')).toContainText('image could not be exported');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const stats = window as Window & {
          __imageExportStats: { canvas: HTMLCanvasElement | null };
        };
        return stats.__imageExportStats.canvas?.width;
      }),
    )
    .toBe(0);

  await page.evaluate(() => {
    const stats = window as Window & {
      __imageExportStats: { setFailure: (shouldFail: boolean) => void };
    };
    stats.__imageExportStats.setFailure(false);
  });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export image' }).click();
  await downloadPromise;
  await expect(
    page.locator('.toast-success').filter({ hasText: 'Image download requested.' }),
  ).toContainText('Check your browser’s downloads.');
});

test('loads an image, supports undo and redo, and exports the selected format', async ({
  page,
}) => {
  await page.goto('/tools/image-editor');
  const imageDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.fillStyle = '#4263eb';
    context.fillRect(0, 0, 2, 1);
    return canvas.toDataURL('image/png');
  });
  const imageBuffer = Buffer.from(imageDataUrl.split(',')[1], 'base64');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'tiny.png',
    mimeType: 'image/png',
    buffer: imageBuffer,
  });

  const preview = page.locator('canvas[aria-label="Preview of tiny.png"]');
  await expect(preview).toBeVisible();
  await expect(page.getByText(/^2 × 1 px · \d+ B$/)).toBeVisible();
  await expect(preview).toHaveAttribute('width', '2');
  await expect(preview).toHaveAttribute('height', '1');
  await page.getByRole('button', { name: 'Rotate right' }).click();
  await expect(preview).toHaveAttribute('width', '1');
  await expect(preview).toHaveAttribute('height', '2');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(preview).toHaveAttribute('width', '2');
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(preview).toHaveAttribute('height', '2');

  await page.getByLabel('Format').selectOption('jpeg');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export image' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('tiny.jpeg');
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The image download stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect(output.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('ultimate-web-tools:history') ?? ''))
    .toContain('Exported an image');
  expect(
    await page.evaluate(() => localStorage.getItem('ultimate-web-tools:history') ?? ''),
  ).not.toContain('tiny.png');
});

test('reports an image export with an invalid output signature', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      callback(new Blob(['not a PNG'], { type: 'image/png' }));
    };
  });
  await page.goto('/tools/image-editor');
  const pngDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.fillStyle = '#4263eb';
    context.fillRect(0, 0, 2, 1);
    return canvas.toDataURL('image/png');
  });
  const png = Buffer.from(pngDataUrl.split(',')[1], 'base64');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'tiny.png',
    mimeType: 'image/png',
    buffer: png,
  });
  await expect(page.locator('canvas[aria-label="Preview of tiny.png"]')).toBeVisible();
  await page.getByRole('button', { name: 'Export image' }).click();
  await expect(page.locator('.toast-error')).toContainText('expected file signature');
});

test('selects a freeform crop, resets and undoes it, then exports the chosen dimensions and name', async ({
  page,
}) => {
  await page.goto('/tools/image-editor');
  const pngDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 100;
    canvas.height = 80;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.fillStyle = '#4263eb';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: 'freeform.png',
    mimeType: 'image/png',
    buffer: Buffer.from(pngDataUrl.split(',')[1], 'base64'),
  });

  const cropPreview = page.getByRole('group', { name: 'Image preview. Drag to select a crop.' });
  await expect(cropPreview).toBeVisible();
  await cropPreview.scrollIntoViewIfNeeded();
  const bounds = await cropPreview.boundingBox();
  if (!bounds) throw new Error('The image preview bounds were unavailable.');
  await page.mouse.move(bounds.x + bounds.width * 0.25, bounds.y + bounds.height * 0.25);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.75);
  await expect(page.locator('.crop-selection')).toBeVisible();
  await page.mouse.up();

  const cropWidth = page.getByRole('spinbutton', { name: 'Width', exact: true });
  const cropHeight = page.getByRole('spinbutton', { name: 'Height', exact: true });
  await expect(cropWidth).toHaveValue('50');
  await expect(cropHeight).toHaveValue('40');
  await page.getByRole('button', { name: 'Reset edits' }).click();
  await expect(cropWidth).toHaveValue('100');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(cropWidth).toHaveValue('50');

  await page.getByLabel('Output width (px)').fill('80');
  await expect(page.getByText('Output dimensions: 80 × 64 px')).toBeVisible();
  await page.getByLabel('File name (without extension)').fill('custom-export');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export image' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('custom-export.png');
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The image download stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const output = Buffer.concat(chunks);
  expect(output.readUInt32BE(16)).toBe(80);
  expect(output.readUInt32BE(20)).toBe(64);
});
