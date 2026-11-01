import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';

async function createPdf(widths: number[]): Promise<Buffer> {
  const document = await PDFDocument.create();
  widths.forEach((width, index) => {
    const page = document.addPage([width, 792]);
    page.drawText(`Page ${index + 1}`, { x: 20, y: 760, size: 12 });
  });
  return Buffer.from(await document.save());
}

async function readDownload(page: Page, buttonName: string): Promise<Buffer> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: buttonName }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The downloaded file stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

test('merges valid PDFs and isolates an invalid file', async ({ page }) => {
  await page.goto('/tools/pdf-toolkit');
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'first.pdf', mimeType: 'application/pdf', buffer: await createPdf([100, 200]) },
    { name: 'second.pdf', mimeType: 'application/pdf', buffer: await createPdf([300]) },
    { name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a PDF') },
  ]);

  await expect(page.getByText('2 valid PDFs · 3 pages')).toBeVisible();
  await expect(page.getByText('broken.pdf')).toBeVisible();
  await page.getByRole('button', { name: 'Process PDFs' }).click();
  await expect(page.getByText('1 output created. Invalid inputs were skipped.')).toBeVisible();

  const bytes = await readDownload(page, 'Download PDF');
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  const merged = await PDFDocument.load(bytes);
  expect(merged.getPageCount()).toBe(3);
  expect(merged.getPages().map((pdfPage) => pdfPage.getSize().width)).toEqual([100, 200, 300]);
});

test('extracts, removes, rotates, reorders, crops, and splits PDF pages', async ({ page }) => {
  await page.goto('/tools/pdf-toolkit');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'pages.pdf',
    mimeType: 'application/pdf',
    buffer: await createPdf([100, 200, 300]),
  });
  await expect(page.locator('.queue-file')).toContainText('3 pages');

  const operation = page.getByLabel('Operation');
  await operation.selectOption({ label: 'Extract pages' });
  await page.getByLabel('Page numbers or ranges').fill('1, 3');
  await page.getByRole('button', { name: 'Process PDFs' }).click();
  const extracted = await PDFDocument.load(await readDownload(page, 'Download PDF'));
  expect(extracted.getPageCount()).toBe(2);
  expect(extracted.getPages().map((pdfPage) => pdfPage.getSize().width)).toEqual([100, 300]);

  await operation.selectOption({ label: 'Remove pages' });
  await page.getByLabel('Page numbers or ranges').fill('2');
  await page.getByRole('button', { name: 'Process PDFs' }).click();
  const removed = await PDFDocument.load(await readDownload(page, 'Download PDF'));
  expect(removed.getPageCount()).toBe(2);
  expect(removed.getPages().map((pdfPage) => pdfPage.getSize().width)).toEqual([100, 300]);

  await operation.selectOption({ label: 'Rotate all pages' });
  await page.getByLabel('Rotation').selectOption('180');
  await page.getByRole('button', { name: 'Process PDFs' }).click();
  const rotated = await PDFDocument.load(await readDownload(page, 'Download PDF'));
  expect(rotated.getPages().every((pdfPage) => pdfPage.getRotation().angle === 180)).toBe(true);

  await operation.selectOption({ label: 'Reorder pages' });
  await page.getByLabel('Page order').fill('3, 1, 2');
  await page.getByRole('button', { name: 'Process PDFs' }).click();
  const reordered = await PDFDocument.load(await readDownload(page, 'Download PDF'));
  expect(reordered.getPages().map((pdfPage) => pdfPage.getSize().width)).toEqual([300, 100, 200]);

  await operation.selectOption({ label: 'Crop visible page area' });
  await page.getByLabel('Margin to crop from each edge (points)').fill('10');
  await page.getByRole('button', { name: 'Process PDFs' }).click();
  const cropped = await PDFDocument.load(await readDownload(page, 'Download PDF'));
  expect(cropped.getPages()[0].getCropBox().width).toBe(80);

  await operation.selectOption({ label: 'Split into one PDF per page' });
  await page.getByRole('button', { name: 'Process PDFs' }).click();
  await expect(page.getByRole('button', { name: 'Download all as ZIP' })).toBeVisible();
  const archive = await JSZip.loadAsync(await readDownload(page, 'Download all as ZIP'));
  expect(Object.keys(archive.files).filter((name) => name.endsWith('.pdf'))).toHaveLength(3);
});

test('adds watermark and page numbers and rewrites structure with validated outputs', async ({
  page,
}) => {
  await page.goto('/tools/pdf-toolkit');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'annotated.pdf',
    mimeType: 'application/pdf',
    buffer: await createPdf([612, 612]),
  });

  const operation = page.getByLabel('Operation');
  for (const label of ['Add a text watermark', 'Add page numbers', 'Rewrite PDF structure']) {
    await operation.selectOption({ label });
    await page.getByRole('button', { name: 'Process PDFs' }).click();
    const bytes = await readDownload(page, 'Download PDF');
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
  }
});
