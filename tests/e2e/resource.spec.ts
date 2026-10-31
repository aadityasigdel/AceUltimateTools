import { expect, test } from '@playwright/test';
import { createFormattingDocx } from '../fixtures/docxFormatting';

test('repeated DOCX conversions release temporary rendering elements', async ({ page }) => {
  const document = Buffer.from(await createFormattingDocx());
  await page.goto('/tools/word-to-pdf');

  for (let cycle = 1; cycle <= 3; cycle += 1) {
    const fileName = `resource-cycle-${cycle}.docx`;
    await page.locator('input[type="file"]').setInputFiles({
      name: fileName,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: document,
    });
    const row = page.getByRole('listitem').filter({ hasText: fileName });
    await expect(row).toContainText('Ready to convert');
    await page.getByRole('button', { name: 'Convert files' }).click();
    await expect(row).toContainText('Conversion complete', { timeout: 30_000 });

    const downloadPromise = page.waitForEvent('download');
    await row.getByRole('button', { name: `Download resource-cycle-${cycle}.pdf` }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`resource-cycle-${cycle}.pdf`);
    const stream = await download.createReadStream();
    if (!stream) throw new Error('The generated PDF stream was unavailable.');
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-');
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.querySelectorAll(
              'article.word-preview, .html2pdf__container, .html2pdf__overlay',
            ).length,
        ),
      )
      .toBe(0);

    await row.getByRole('button', { name: `Remove ${fileName}` }).click();
    await expect(row).toHaveCount(0);
  }
});

test('repeated image edit and export cycles clean up temporary resources', async ({ page }) => {
  await page.addInitScript(() => {
    const stats = {
      activeUrls: new Set<string>(),
      exportCanvases: [] as HTMLCanvasElement[],
    };
    Object.defineProperty(window, '__resourceStats', { value: stats });
    const createObjectURL = URL.createObjectURL.bind(URL);
    const revokeObjectURL = URL.revokeObjectURL.bind(URL);
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    URL.createObjectURL = (object) => {
      const url = createObjectURL(object);
      stats.activeUrls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      stats.activeUrls.delete(url);
      revokeObjectURL(url);
    };
    HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
      stats.exportCanvases.push(this);
      return toBlob.call(this, callback, ...args);
    };
  });

  await page.goto('/tools/image-editor');
  const imageDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas rendering is unavailable.');
    context.fillStyle = '#4263eb';
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  });
  const image = Buffer.from(imageDataUrl.split(',')[1], 'base64');

  for (let cycle = 1; cycle <= 3; cycle += 1) {
    const fileName = `resource-cycle-${cycle}.png`;
    await page.locator('input[type="file"]').setInputFiles({
      name: fileName,
      mimeType: 'image/png',
      buffer: image,
    });

    const preview = page.locator(`canvas[aria-label="Preview of ${fileName}"]`);
    await expect(preview).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const stats = window as Window & {
            __resourceStats: { activeUrls: Set<string> };
          };
          return stats.__resourceStats.activeUrls.size;
        }),
      )
      .toBe(1);

    await page.getByRole('button', { name: 'Rotate right' }).click();
    await expect(preview).toHaveAttribute('width', '1');
    await expect(preview).toHaveAttribute('height', '2');
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export image' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`resource-cycle-${cycle}.png`);

    await expect
      .poll(() =>
        page.evaluate(() => {
          const stats = window as Window & {
            __resourceStats: { activeUrls: Set<string>; exportCanvases: HTMLCanvasElement[] };
          };
          return {
            activeUrls: stats.__resourceStats.activeUrls.size,
            clearedCanvases: stats.__resourceStats.exportCanvases.filter(
              (canvas) => canvas.width === 0 && canvas.height === 0,
            ).length,
          };
        }),
      )
      .toEqual({ activeUrls: 1, clearedCanvases: cycle });

    await page.getByRole('button', { name: 'Choose another image' }).click();
    await expect(preview).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const stats = window as Window & {
            __resourceStats: { activeUrls: Set<string> };
          };
          return stats.__resourceStats.activeUrls.size;
        }),
      )
      .toBe(0);
  }
});
