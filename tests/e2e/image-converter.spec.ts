import { expect, test, type Download, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { formatFileSize } from '../../src/core/files/validation';

async function createPng(
  page: Page,
  options: { width: number; height: number; color: string | null },
): Promise<Buffer> {
  const data = await page.evaluate(({ width, height, color }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    if (color) {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is unavailable.');
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, options);
  return Buffer.from(data, 'base64');
}

async function readDownload(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The download stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

test('converts a batch, validates dimensions, isolates invalid files, and creates a ZIP', async ({
  page,
}) => {
  const png = await createPng(page, { width: 100, height: 80, color: '#315b88' });
  await page.goto('/tools/image-converter');
  await expect(page.getByRole('main')).toHaveAttribute('id', 'main-content');
  const headingFontSize = await page
    .getByRole('heading', { name: 'Image Converter' })
    .evaluate((heading) => Number.parseFloat(getComputedStyle(heading).fontSize));
  expect(headingFontSize).toBeGreaterThanOrEqual(32);
  expect(headingFontSize).toBeLessThanOrEqual(52.8);
  await page.locator('input[type="file"]').setInputFiles([
    { name: 'sample.png', mimeType: 'image/png', buffer: png },
    { name: 'sample.png', mimeType: 'image/png', buffer: png },
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a PNG') },
  ]);

  const invalidFile = page.getByRole('listitem').filter({ hasText: 'broken.png' });
  await expect(invalidFile).toContainText('Invalid');
  await expect(invalidFile).toContainText('contents do not match the supported signature');
  await page.getByLabel('Output format').selectOption('webp');
  await page.getByLabel('Width (px)').fill('50');
  await page.getByLabel('Output filename (optional)').fill('converted');
  await page.getByRole('button', { name: 'Convert 2 images' }).click();

  const results = page.getByRole('region', { name: 'Converted images' });
  await expect(results.getByRole('listitem')).toHaveCount(2, { timeout: 30_000 });
  const firstOutput = results.getByRole('listitem').filter({ hasText: 'converted.webp' });
  const secondOutput = results.getByRole('listitem').filter({ hasText: 'converted (2).webp' });
  await expect(firstOutput).toContainText('50 × 40 px');
  await expect(secondOutput).toContainText('50 × 40 px');

  const zipPromise = page.waitForEvent('download');
  await results.getByRole('button', { name: 'Download all as ZIP' }).click();
  const zip = await JSZip.loadAsync(await readDownload(await zipPromise));
  expect(
    Object.keys(zip.files)
      .filter((name) => !zip.files[name].dir)
      .sort(),
  ).toEqual(['converted (2).webp', 'converted.webp']);
  const converted = await zip.file('converted.webp')?.async('uint8array');
  if (!converted) throw new Error('The ZIP did not contain the first converted image.');
  expect(converted.subarray(0, 4)).toEqual(Buffer.from('RIFF'));
  const outputSize = formatFileSize(converted.byteLength);
  const difference = png.byteLength - converted.byteLength;
  const differenceLabel =
    difference > 0
      ? `${formatFileSize(difference)} smaller`
      : difference < 0
        ? `${formatFileSize(Math.abs(difference))} larger`
        : 'Same file size';
  await expect(firstOutput).toContainText(`${outputSize} · ${differenceLabel}`);
  await expect(firstOutput).toContainText(`Original: ${formatFileSize(png.byteLength)}`);

  const clearDialogPromise = page.getByRole('dialog', { name: 'Clear selected images?' });
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await clearDialogPromise.getByRole('button', { name: 'Clear selection' }).click();
  await page.getByRole('link', { name: /Ultimate Web Tools/ }).click();
  const activity = page.getByRole('region', { name: 'Local activity' });
  await expect(activity).toContainText('Partially completed');
  await expect(activity).toContainText('3 inputs · 2 outputs');
});

test('applies the selected JPEG background to transparent pixels', async ({ page }) => {
  const transparentPng = await createPng(page, { width: 16, height: 16, color: null });
  await page.goto('/tools/image-converter');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'transparent.png',
    mimeType: 'image/png',
    buffer: transparentPng,
  });
  await page.getByLabel('Output format').selectOption('jpeg');
  await page.getByLabel('Background for transparent areas').evaluate((element) => {
    const input = element as HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setValue?.call(input, '#ff0000');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.getByRole('button', { name: 'Convert 1 image' }).click();
  const results = page.getByRole('region', { name: 'Converted images' });
  await expect(results.getByRole('listitem')).toContainText('transparent.jpg', {
    timeout: 30_000,
  });

  const downloadPromise = page.waitForEvent('download');
  await results.getByRole('button', { name: 'Download', exact: true }).click();
  const jpeg = await readDownload(await downloadPromise);
  expect(jpeg.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  const pixel = await page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(bitmap, 0, 0);
    const color = Array.from(context.getImageData(8, 8, 1, 1).data);
    bitmap.close();
    return color;
  }, jpeg.toString('base64'));
  expect(pixel[0]).toBeGreaterThan(200);
  expect(pixel[1]).toBeLessThan(60);
  expect(pixel[2]).toBeLessThan(60);
});

test('removes a solid background and preserves transparency in PNG output', async ({ page }) => {
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 1;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    const pixels = context.createImageData(2, 1);
    pixels.data.set([255, 255, 255, 255, 20, 70, 180, 255]);
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.goto('/tools/image-converter');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'background.png',
    mimeType: 'image/png',
    buffer: Buffer.from(image, 'base64'),
  });
  await page.getByLabel('Output format').selectOption('png');
  await page.getByLabel('Make a solid-color background transparent').check();
  await page.getByRole('button', { name: 'Convert 1 image' }).click();
  const results = page.getByRole('region', { name: 'Converted images' });
  await expect(results.getByRole('listitem')).toContainText('background.png', {
    timeout: 30_000,
  });

  const downloadPromise = page.waitForEvent('download');
  await results.getByRole('button', { name: 'Download', exact: true }).click();
  const png = await readDownload(await downloadPromise);
  const outputPixels = await page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, 2, 1).data;
    bitmap.close();
    return [pixels[3], pixels[7]];
  }, png.toString('base64'));
  expect(outputPixels).toEqual([0, 255]);
});

test('traces raster images into downloadable SVG vector paths', async ({ page }) => {
  const image = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 4;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 8, 4);
    context.fillStyle = '#e02040';
    context.fillRect(0, 0, 4, 4);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.goto('/tools/image-converter');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'artwork.png',
    mimeType: 'image/png',
    buffer: Buffer.from(image, 'base64'),
  });
  await page.getByLabel('Output format').selectOption('svg');
  await page.getByRole('button', { name: 'Trace 1 image to SVG' }).click();
  const results = page.getByRole('region', { name: 'Converted images' });
  await expect(results.getByRole('listitem')).toContainText('artwork.svg', {
    timeout: 30_000,
  });

  const downloadPromise = page.waitForEvent('download');
  await results.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('artwork.svg');
  const svg = (await readDownload(download)).toString('utf8');
  expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
  expect(svg).toContain('viewBox="0 0 8 4"');
  expect(svg).toContain('<path fill="#');
  expect(svg).not.toContain('<image');
});

test('converts only the first frame from GIF input', async ({ page }) => {
  await page.goto('/tools/image-converter');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'one-pixel.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
  });
  await page.getByLabel('Output format').selectOption('png');
  await page.getByRole('button', { name: 'Convert 1 image' }).click();
  await expect(
    page.getByRole('region', { name: 'Converted images' }).getByRole('listitem'),
  ).toContainText('one-pixel.png', { timeout: 30_000 });
});

test('records a failed conversion without losing the selected file history', async ({ page }) => {
  await page.goto('/tools/image-converter');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'corrupt.png',
    mimeType: 'image/png',
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
  });
  const selectedFile = page.getByRole('listitem').filter({ hasText: 'corrupt.png' });
  await expect(selectedFile).toContainText('Ready');
  await page.getByRole('button', { name: 'Convert 1 image' }).click();
  await expect(selectedFile).toContainText('Failed', { timeout: 30_000 });
  await expect(page.getByRole('region', { name: 'Converted images' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Clear selection' }).click();
  await page
    .getByRole('dialog', { name: 'Clear selected images?' })
    .getByRole('button', { name: 'Clear selection' })
    .click();
  await page.getByRole('link', { name: /Ultimate Web Tools/ }).click();
  const activity = page.getByRole('region', { name: 'Local activity' });
  await expect(activity).toContainText('Failed');
  await expect(activity).toContainText('1 input · 0 outputs');
});
