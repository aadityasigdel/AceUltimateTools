import { expect, test, type Download, type Page } from '@playwright/test';

async function createPng(page: Page, width: number, height: number): Promise<Buffer> {
  const data = await page.evaluate(
    ({ width, height }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is unavailable.');
      context.fillStyle = '#102030';
      context.fillRect(0, 0, width, height);
      return canvas.toDataURL('image/png').split(',')[1];
    },
    { width, height },
  );
  return Buffer.from(data, 'base64');
}

async function readDownload(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  if (!stream) throw new Error('The image download stream was unavailable.');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

test('edits overlay layers and exports the composed image', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/tools/image-editor');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'layered.png',
    mimeType: 'image/png',
    buffer: await createPng(page, 320, 240),
  });

  const canvas = page.locator('.canvas-interaction');
  await expect(page.locator('canvas[aria-label="Preview of layered.png"]')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Transform' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('tab', { name: 'Export' })).toBeVisible();
  await page.getByRole('tab', { name: 'View' }).click();
  await expect(page.getByLabel('Zoom')).toBeVisible();
  await page.getByRole('tab', { name: 'Transform' }).click();
  await expect(page.getByLabel('Crop aspect ratio')).toBeVisible();
  const desktopStageWidth = await page
    .locator('.canvas-stage')
    .evaluate((element) => element.getBoundingClientRect().width);
  expect(desktopStageWidth).toBeGreaterThan(700);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileLayout = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    stageWidth: document.querySelector('.canvas-stage')?.getBoundingClientRect().width ?? 0,
    canvasWidth: document.querySelector('.canvas-interaction')?.getBoundingClientRect().width ?? 0,
  }));
  expect(mobileLayout.documentWidth).toBeLessThanOrEqual(mobileLayout.viewportWidth);
  expect(mobileLayout.canvasWidth).toBeLessThanOrEqual(mobileLayout.stageWidth);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('button', { name: 'Brush tool' }).click();
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('The image canvas is not visible.');
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await page.getByRole('tab', { name: 'Layers' }).click();
  const firstLayerRow = page
    .locator('.editor-layer-row')
    .filter({ has: page.getByRole('button', { name: 'Select layer Layer 1' }) });
  await expect(firstLayerRow.locator('.editor-layer-count')).toHaveText('1');

  await page.getByRole('button', { name: 'Add layer' }).click();
  await page.getByLabel('Layer name').fill('Annotations');
  await page.getByLabel('Layer name').press('Tab');
  await expect(page.getByRole('button', { name: 'Select layer Annotations' })).toBeVisible();

  await page.getByRole('button', { name: 'Text tool' }).click();
  const updatedBounds = await canvas.boundingBox();
  if (!updatedBounds) throw new Error('The image canvas is not visible.');
  await page.mouse.click(updatedBounds.x + 30, updatedBounds.y + 30);
  const textInput = page.getByRole('textbox', { name: 'Text on image' });
  await expect(textInput).toBeFocused();
  await textInput.fill('Hi!');
  await textInput.press('Enter');
  await page.getByRole('tab', { name: 'Layers' }).click();
  const annotationRow = page
    .locator('.editor-layer-row')
    .filter({ has: page.getByRole('button', { name: 'Select layer Annotations' }) });
  await expect(annotationRow.locator('.editor-layer-count')).toHaveText('1');

  const textSelection = page.locator('.editor-text-selection');
  await expect(textSelection).toBeVisible();
  const selectedTextBounds = await textSelection.boundingBox();
  if (!selectedTextBounds) throw new Error('The selected text bounds are not visible.');
  await page.mouse.dblclick(selectedTextBounds.x + 8, selectedTextBounds.y + 8);
  await expect(textInput).toHaveValue('Hi!');
  await textInput.fill('Hi there!');
  await textInput.press('Enter');
  await page.getByRole('tab', { name: 'Layers' }).click();
  await expect(annotationRow.locator('.editor-layer-count')).toHaveText('1');
  await page.getByRole('tab', { name: 'Draw' }).click();
  await page.getByLabel('Text font family').selectOption('Georgia, serif');
  await expect(page.getByLabel('Text font family')).toHaveValue('Georgia, serif');
  const fontSize = page.getByLabel('Text font size');
  const previousFontSize = Number(await fontSize.inputValue());
  await fontSize.focus();
  await fontSize.press('ArrowRight');
  await expect(fontSize).toHaveValue(String(previousFontSize + 1));
  await expect(page.getByText(`${previousFontSize + 1} px`, { exact: true })).toBeVisible();
  await page.getByLabel('Text and drawing color').fill('#ff0000');
  await expect(page.getByLabel('Text and drawing color')).toHaveValue('#ff0000');

  const textBounds = await canvas.boundingBox();
  if (!textBounds) throw new Error('The image canvas is not visible.');
  await page.mouse.move(textBounds.x + 35, textBounds.y + 35);
  await page.mouse.down();
  await page.mouse.move(textBounds.x + 75, textBounds.y + 65);
  await page.mouse.up();
  const beforeResize = await textSelection.boundingBox();
  if (!beforeResize) throw new Error('The selected text bounds are not visible.');
  const resizeHandle = page.getByRole('button', { name: 'Resize selected text' });
  const resizeBounds = await resizeHandle.boundingBox();
  if (!resizeBounds) throw new Error('The text resize handle is not visible.');
  await page.mouse.move(
    resizeBounds.x + resizeBounds.width / 2,
    resizeBounds.y + resizeBounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    resizeBounds.x + resizeBounds.width / 2 + 20,
    resizeBounds.y + resizeBounds.height / 2 + 20,
  );
  await page.mouse.up();
  const afterResize = await textSelection.boundingBox();
  if (!afterResize) throw new Error('The resized text bounds are not visible.');
  expect(afterResize.width).toBeGreaterThan(beforeResize.width);

  await page.getByRole('button', { name: 'Rectangle tool' }).click();
  await page.mouse.move(updatedBounds.x + 80, updatedBounds.y + 80);
  await page.mouse.down();
  await page.mouse.move(updatedBounds.x + 120, updatedBounds.y + 110);
  await page.mouse.up();
  await page.getByRole('tab', { name: 'Layers' }).click();
  await expect(annotationRow.locator('.editor-layer-count')).toHaveText('2');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(annotationRow.locator('.editor-layer-count')).toHaveText('1');
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(annotationRow.locator('.editor-layer-count')).toHaveText('2');

  await page.getByRole('tab', { name: 'Layers' }).click();
  await page.getByRole('button', { name: 'Hide layer Annotations' }).click();
  await expect(page.getByRole('button', { name: 'Show layer Annotations' })).toBeVisible();
  await page.getByRole('button', { name: 'Show layer Annotations' }).click();
  await page.getByLabel('Blend mode').selectOption('soft-light');
  await expect(page.getByLabel('Blend mode')).toHaveValue('soft-light');
  await page.getByRole('button', { name: 'Duplicate selected layer' }).click();
  await expect(page.getByRole('button', { name: 'Select layer Annotations copy' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Select layer Annotations copy' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(page.getByRole('button', { name: 'Select layer Annotations copy' })).toBeVisible();

  await page.getByLabel('Choose image files to add as layers').setInputFiles({
    name: 'overlay.png',
    mimeType: 'image/png',
    buffer: await createPng(page, 120, 80),
  });
  await expect(page.getByRole('button', { name: 'Select layer overlay' })).toBeVisible();
  await expect(page.getByLabel('Position X (px)')).toBeVisible();
  await page.getByRole('button', { name: 'Select tool' }).click();
  const overlayBounds = await canvas.boundingBox();
  if (!overlayBounds) throw new Error('The image canvas is not visible.');
  await page.mouse.click(overlayBounds.x + 110, overlayBounds.y + 100);
  await page.getByRole('tab', { name: 'Layers' }).click();
  await expect(page.getByRole('button', { name: 'Delete selected object' })).toBeVisible();
  const overlayRow = page
    .locator('.editor-layer-row')
    .filter({ has: page.getByRole('button', { name: 'Select layer overlay' }) });
  await page.getByRole('button', { name: 'Delete selected object' }).click();
  await expect(overlayRow.locator('.editor-layer-count')).toHaveText('0');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(overlayRow.locator('.editor-layer-count')).toHaveText('1');
  await page.getByRole('button', { name: 'Select layer overlay' }).click();
  await page.getByRole('button', { name: 'Erase object tool' }).click();
  const refreshedOverlayBounds = await canvas.boundingBox();
  if (!refreshedOverlayBounds) throw new Error('The image canvas is not visible.');
  await page.mouse.click(refreshedOverlayBounds.x + 110, refreshedOverlayBounds.y + 100);
  await expect(overlayRow.locator('.editor-layer-count')).toHaveText('0');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(overlayRow.locator('.editor-layer-count')).toHaveText('1');

  await page.getByRole('tab', { name: 'Adjust' }).click();
  await page.getByLabel('Preset').selectOption('vivid');

  await page.getByRole('heading', { name: 'Image Editor' }).click();
  await page.keyboard.press('t');
  await expect(page.getByRole('button', { name: 'Text tool' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('tab', { name: 'Layers' }).click();

  await page.getByRole('tab', { name: 'Export' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export image' }).click();
  const output = await readDownload(await downloadPromise);
  expect(output.subarray(0, 8)).toEqual(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  expect(output.readUInt32BE(16)).toBe(320);
  expect(output.readUInt32BE(20)).toBe(240);

  const centerPixel = await page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = image.width;
    outputCanvas.height = image.height;
    const context = outputCanvas.getContext('2d');
    if (!context) throw new Error('Canvas is unavailable.');
    context.drawImage(image, 0, 0);
    const pixel = Array.from(context.getImageData(160, 120, 1, 1).data);
    image.close();
    return pixel;
  }, output.toString('base64'));
  expect(centerPixel).toEqual([244, 239, 255, 255]);
});
