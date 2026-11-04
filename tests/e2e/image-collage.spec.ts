import { expect, test, type Download, type Locator, type Page } from '@playwright/test';

async function createPng(page: Page, color: string): Promise<Buffer> {
  const data = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 12;
    canvas.height = 8;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.fillStyle = fill;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  }, color);
  return Buffer.from(data, 'base64');
}

async function createSplitPng(page: Page): Promise<Buffer> {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 100;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.fillStyle = '#ff0000';
    context.fillRect(0, 0, 100, 100);
    context.fillStyle = '#0000ff';
    context.fillRect(100, 0, 100, 100);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(data, 'base64');
}

async function readDownload(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The download stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function selectRadioCard(group: Locator, label: string): Promise<void> {
  await group.locator('.collage-layout-option').filter({ hasText: label }).click();
}

test('arranges many images in layout presets and exports a validated PNG', async ({ page }) => {
  await page.goto('/tools/image-collage');
  await expect(page.getByRole('heading', { name: 'Image Collage Maker' })).toBeVisible();
  const colors = [
    '#ff0000',
    '#00ff00',
    '#0000ff',
    '#ffff00',
    '#ff00ff',
    '#00ffff',
    '#ff8800',
    '#8844ff',
    '#44aa88',
    '#eeeeee',
    '#223344',
    '#aa3344',
  ];
  const files = await Promise.all(
    colors.map(async (color, index) => ({
      name: `photo-${index + 1}.png`,
      mimeType: 'image/png',
      buffer: await createPng(page, color),
    })),
  );
  await page.locator('input[type="file"]').setInputFiles(files);
  await expect(page.locator('.collage-image-list').getByRole('listitem')).toHaveCount(12);
  await expect(
    page.getByRole('img', { name: /grid collage preview with 12 images/i }),
  ).toBeVisible();

  const layoutPicker = page.getByRole('radiogroup', { name: 'Image placement' });
  await expect(layoutPicker.getByRole('radio')).toHaveCount(5);
  await expect(layoutPicker.locator('.collage-layout-thumb')).toHaveCount(5);
  for (const name of [
    'Even grid',
    'Featured image',
    'Masonry columns',
    'Filmstrip rows',
    'Polaroid wall',
  ]) {
    await expect(layoutPicker.getByRole('radio', { name })).toBeVisible();
  }
  await selectRadioCard(layoutPicker, 'Masonry columns');
  await expect(layoutPicker.getByRole('radio', { name: 'Masonry columns' })).toBeChecked();
  await expect(layoutPicker.locator('.collage-layout-option.is-selected')).toContainText(
    'Masonry columns',
  );
  await expect(
    page.getByRole('img', { name: /masonry collage preview with 12 images/i }),
  ).toBeVisible();
  const framePicker = page.getByRole('radiogroup', { name: 'Frame style' });
  await expect(framePicker.getByRole('radio')).toHaveCount(5);
  await selectRadioCard(framePicker, 'Rounded edge');
  await expect(page.getByRole('slider', { name: /Corner roundness/ })).toBeVisible();
  await selectRadioCard(framePicker, 'Solid border');
  await page.getByLabel('Frame color').evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) {
      throw new Error('The frame color control should be an input.');
    }
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    if (!setValue) throw new Error('The frame color input cannot be updated.');
    setValue.call(element, '#00ff00');
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.getByLabel('Frame color')).toHaveValue('#00ff00');
  await page.getByRole('slider', { name: /Frame width/ }).press('End');
  await page.getByLabel('Canvas shape').selectOption('landscape');
  await page.getByLabel('Spacing').fill('20');
  await page.getByLabel('Maximum dimension').selectOption('1200');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PNG' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('image-collage.png');
  const bytes = await readDownload(download);
  expect(bytes.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  const exportResult = await page.evaluate(async (encoded) => {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(image, 0, 0);
    const borderPixel = [...context.getImageData(5, 5, 1, 1).data.slice(0, 3)];
    const result = { width: image.width, height: image.height, borderPixel };
    image.close();
    return result;
  }, bytes.toString('base64'));
  expect(exportResult).toEqual({
    width: 1200,
    height: 800,
    borderPixel: [0, 255, 0],
  });
  await expect(page.locator('p[role="status"]')).toContainText(
    'Collage exported as image-collage.png',
  );
});

test('supports image ordering, feature placement, invalid input feedback, and clearing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tools/image-collage');
  const responsiveLayout = await page.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(responsiveLayout.pageWidth).toBeLessThanOrEqual(responsiveLayout.viewportWidth);
  await page.locator('input[type="file"]').setInputFiles([
    {
      name: 'red.png',
      mimeType: 'image/png',
      buffer: await createPng(page, '#ff0000'),
    },
    {
      name: 'blue.png',
      mimeType: 'image/png',
      buffer: await createPng(page, '#0000ff'),
    },
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') },
  ]);
  await expect(page.locator('.collage-image-list').getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Some files could not be added' })).toBeVisible();

  await selectRadioCard(
    page.getByRole('radiogroup', { name: 'Image placement' }),
    'Featured image',
  );
  await page.getByRole('button', { name: 'Move blue.png earlier' }).click();
  await expect(
    page.getByRole('img', { name: /feature collage preview with 2 images/i }),
  ).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PNG' }).click();
  const bytes = await readDownload(await downloadPromise);
  const sample = await page.evaluate(async (encoded) => {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(image, 0, 0);
    image.close();
    return [...context.getImageData(100, 100, 1, 1).data];
  }, bytes.toString('base64'));
  expect(sample[2]).toBeGreaterThan(200);

  await page.getByRole('button', { name: 'Clear images' }).click();
  await expect(page.getByText('Your collage preview will appear here')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export PNG' })).toBeDisabled();
});

test('exports an exact custom canvas size', async ({ page }) => {
  await page.goto('/tools/image-collage');
  await page.locator('input[type="file"]').setInputFiles([
    {
      name: 'custom-size.png',
      mimeType: 'image/png',
      buffer: await createPng(page, '#ff0000'),
    },
  ]);
  await page.getByLabel('Canvas shape').selectOption('custom');
  await page.getByLabel('Canvas width (px)').fill('5000');
  await page.getByLabel('Canvas height (px)').fill('5000');
  await expect(page.getByRole('alert')).toContainText('maximum of 20 megapixels');
  await expect(page.getByRole('button', { name: 'Export PNG' })).toBeDisabled();
  await page.getByLabel('Canvas width (px)').fill('1000');
  await page.getByLabel('Canvas height (px)').fill('800');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PNG' }).click();
  const dimensions = await page.evaluate(
    async (encoded) => {
      const binary = atob(encoded);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const result = { width: image.width, height: image.height };
      image.close();
      return result;
    },
    (await readDownload(await downloadPromise)).toString('base64'),
  );
  expect(dimensions).toEqual({ width: 1000, height: 800 });
});

test('lets users drag to frame and scroll to zoom an image crop', async ({ page }) => {
  await page.goto('/tools/image-collage');
  await page.locator('input[type="file"]').setInputFiles([
    {
      name: 'split-image.png',
      mimeType: 'image/png',
      buffer: await createSplitPng(page),
    },
  ]);
  const cropFrame = page.getByRole('img', { name: /Frame split-image\.png/ });
  await expect(cropFrame).toBeVisible();
  await expect(page.getByLabel('Horizontal framing')).toHaveCount(0);
  await cropFrame.hover();
  await page.mouse.wheel(0, -100);
  await expect(page.locator('.collage-crop-actions')).toContainText('110%');
  const bounds = await cropFrame.boundingBox();
  if (!bounds) throw new Error('The crop frame should have a visible bounding box.');
  const startX = bounds.x + bounds.width / 2;
  const startY = bounds.y + bounds.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - bounds.width * 0.65, startY, { steps: 6 });
  await page.mouse.up();
  await page.getByLabel('Maximum dimension').selectOption('1200');

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PNG' }).click();
  const bytes = await readDownload(await downloadPromise);
  const sample = await page.evaluate(async (encoded) => {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(image, 0, 0);
    image.close();
    return [...context.getImageData(600, 600, 1, 1).data];
  }, bytes.toString('base64'));
  expect(sample[2]).toBeGreaterThan(200);
  expect(sample[0]).toBeLessThan(20);
  await page.getByRole('button', { name: 'Reset framing' }).click();
  await expect(page.locator('.collage-crop-actions')).toContainText('100%');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.locator('.collage-crop-actions')).toContainText('110%');
});
