import { expect, test } from '@playwright/test';
import { createFormattingDocx } from '../fixtures/docxFormatting';

test('repeated DOCX conversions release temporary rendering elements', async ({ page }) => {
  const document = Buffer.from(await createFormattingDocx());
  await page.goto('/tools/word-to-pdf');
  await expect(page.getByRole('heading', { name: 'Word to PDF', level: 1 })).toBeVisible();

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
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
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

test('loads and exports generated 12 MP JPEG and 24 MP WebP images', async ({
  page,
  browserName,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const probe = { lastHeartbeat: performance.now(), maxHeartbeatDelay: 0 };
    Object.defineProperty(window, '__resourceHeartbeat', { value: probe });
    window.setInterval(() => {
      const now = performance.now();
      probe.maxHeartbeatDelay = Math.max(probe.maxHeartbeatDelay, now - probe.lastHeartbeat);
      probe.lastHeartbeat = now;
    }, 50);
  });

  await page.goto('/tools/image-editor');
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
  const cases = [
    { name: 'generated-12mp.jpg', width: 4000, height: 3000, format: 'jpeg' as const },
    { name: 'generated-24mp.webp', width: 6000, height: 4000, format: 'webp' as const },
  ];

  for (const imageCase of cases) {
    if (imageCase.format === 'webp') {
      await page.getByRole('button', { name: 'Choose another image' }).click();
      await expect(page.locator('canvas[aria-label^="Preview of"]')).toHaveCount(0);
    }

    const imageDataUrl = await page.evaluate(({ width, height, format }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas rendering is unavailable.');

      const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
      gradient.addColorStop(0, '#284b63');
      gradient.addColorStop(0.5, '#a7c7b7');
      gradient.addColorStop(1, '#e8b87a');
      context.fillStyle = gradient;
      context.fillRect(0, 0, canvas.width, canvas.height);
      for (let index = 0; index < 1200; index += 1) {
        const x = (index * 7919) % canvas.width;
        const y = (index * 104729) % canvas.height;
        const shade = (index * 37) % 80;
        context.fillStyle = `rgba(${shade + 80}, ${shade + 100}, ${shade + 120}, 0.2)`;
        context.fillRect(x, y, 80, 60);
      }

      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/webp';
      const dataUrl = canvas.toDataURL(mimeType, 0.88);
      if (!dataUrl.startsWith(`data:${mimeType};`)) {
        throw new Error(`The browser could not generate a ${mimeType} test fixture.`);
      }
      canvas.width = 0;
      canvas.height = 0;
      return dataUrl;
    }, imageCase);
    const image = Buffer.from(imageDataUrl.split(',')[1], 'base64');
    const expectedMimeType = imageCase.format === 'jpeg' ? 'image/jpeg' : 'image/webp';
    await page.evaluate(() => {
      const probe = (
        window as Window & {
          __resourceHeartbeat: { lastHeartbeat: number; maxHeartbeatDelay: number };
        }
      ).__resourceHeartbeat;
      probe.lastHeartbeat = performance.now();
      probe.maxHeartbeatDelay = 0;
    });

    const loadStartedAt = Date.now();
    await page.locator('input[type="file"]').setInputFiles({
      name: imageCase.name,
      mimeType: expectedMimeType,
      buffer: image,
    });
    const preview = page.locator(`canvas[aria-label="Preview of ${imageCase.name}"]`);
    await expect(preview).toBeVisible();
    await expect(
      page.getByText(`${imageCase.width} × ${imageCase.height} px`, { exact: false }),
    ).toBeVisible();
    const loadDurationMs = Date.now() - loadStartedAt;

    const exportStartedAt = Date.now();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export image' }).click();
    const download = await downloadPromise;
    const outputName = `generated-${imageCase.name.split('-')[1].split('.')[0]}.png`;
    expect(download.suggestedFilename()).toBe(outputName);
    const stream = await download.createReadStream();
    if (!stream) throw new Error('The generated image stream was unavailable.');
    let outputBytes = 0;
    const header: number[] = [];
    for await (const chunk of stream) {
      const bytes = Buffer.from(chunk);
      if (header.length < 8) header.push(...bytes.subarray(0, 8 - header.length));
      outputBytes += bytes.byteLength;
    }
    expect(Buffer.from(header)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );

    const measurements = await page.evaluate(() => {
      const probe = (
        window as Window & {
          __resourceHeartbeat: { maxHeartbeatDelay: number };
        }
      ).__resourceHeartbeat;
      return {
        userAgent: navigator.userAgent,
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemoryGiB: 'deviceMemory' in navigator ? navigator.deviceMemory : null,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        maxHeartbeatDelayMs: Math.round(probe.maxHeartbeatDelay),
      };
    });
    console.info(
      JSON.stringify({
        resourceProbe: `${(imageCase.width * imageCase.height) / 1_000_000}mp-image`,
        browserName,
        inputDimensions: `${imageCase.width}x${imageCase.height}`,
        inputMimeType: expectedMimeType,
        inputBytes: image.byteLength,
        loadDurationMs,
        exportDurationMs: Date.now() - exportStartedAt,
        outputMimeType: 'image/png',
        outputBytes,
        ...measurements,
      }),
    );
  }
});
