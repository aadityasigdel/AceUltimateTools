import { expect, test } from '@playwright/test';

test('shows the available tools and opens the image editor', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Local-first by default' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Color theme' })).toHaveValue('midnight');
  await expect(page.getByRole('button', { name: /shortcuts/i })).toBeVisible();
  await page.goto('/tools/image-editor');
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
  await expect(page.getByRole('button', { name: /choose files/i })).toBeVisible();
});

test('home bento layout adapts without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  const desktopColumns = await page.locator('.home-hero-grid').evaluate((element) => {
    return getComputedStyle(element).gridTemplateColumns.split(' ').length;
  });
  expect(desktopColumns).toBe(2);

  await page.setViewportSize({ width: 390, height: 844 });
  const mobileLayout = await page.locator('.home-hero-grid').evaluate((element) => ({
    columns: getComputedStyle(element).gridTemplateColumns.split(' ').length,
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(mobileLayout.columns).toBe(1);
  expect(mobileLayout.documentWidth).toBeLessThanOrEqual(mobileLayout.viewportWidth);
  await expect(
    page.getByRole('button', { name: 'Open keyboard shortcuts (Ctrl or Command plus K)' }),
  ).toBeVisible();
});

test('home and tool pages use wide desktop viewports', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');

  const shellWidth = await page.locator('.app-shell').evaluate((element) => {
    return element.getBoundingClientRect().width;
  });
  const homeContentWidth = await page.locator('.home-page').evaluate((element) => {
    return element.getBoundingClientRect().width;
  });
  const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(shellWidth).toBe(1920);
  expect(homeContentWidth).toBeGreaterThan(1800);
  expect(documentWidth).toBeLessThanOrEqual(1920);

  await page.goto('/tools/image-editor');
  const toolPageWidth = await page.locator('.tool-page').evaluate((element) => {
    return element.getBoundingClientRect().width;
  });
  expect(toolPageWidth).toBeGreaterThan(1500);

  await page.goto('/tools/image-converter');
  const wideToolPageWidth = await page.locator('.tool-page').evaluate((element) => {
    return element.getBoundingClientRect().width;
  });
  expect(wideToolPageWidth).toBeGreaterThan(1750);
});

test('offers named theme presets and a styled return-to-catalog link', async ({ page }) => {
  await page.goto('/tools/image-editor');
  const theme = page.getByRole('combobox', { name: 'Color theme' });
  await expect(theme.locator('option')).toHaveText([
    'System',
    'Light',
    'Dark',
    'Midnight',
    'Forest',
    'Rose',
  ]);
  const backLink = page.getByRole('link', { name: 'All tools' });
  await expect(backLink).toHaveAttribute('href', '/');
  await backLink.click();
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
});

test('searches, filters, and remembers favorite tools', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  await expect(search).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await page.keyboard.press('/');
  await expect(search).toBeFocused();
  await search.fill('make Word document printable');
  await expect(page.getByRole('link', { name: /Word to PDF/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Image Editor/ })).toBeHidden();

  await search.clear();
  await page.getByRole('button', { name: 'Images' }).click();
  await expect(page.getByRole('link', { name: /Image Editor/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Word to PDF/ })).toBeHidden();

  await page.getByRole('button', { name: 'All tools' }).click();
  const secondTab = await page.context().newPage();
  await secondTab.goto('/');
  await page.getByRole('button', { name: 'Add Image Editor to favorites' }).click();
  await expect(page.getByRole('status')).toContainText('Added to favorites.');
  await expect(
    page.getByRole('button', { name: 'Remove Image Editor from favorites' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    secondTab.getByRole('button', { name: 'Remove Image Editor from favorites' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();
  await expect(page.getByRole('link', { name: /Image Editor/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Word to PDF/ })).toBeHidden();
  await search.fill('no matching tool');
  await expect(page.getByRole('heading', { name: 'No tools found' })).toBeVisible();
  await page.getByRole('button', { name: 'Show all tools' }).click();
  await expect(page.getByRole('link', { name: /Image Editor/ })).toBeVisible();
});

test('clears search, category, and favorites filters in one action', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'Search tools' });
  await search.fill('image editor');
  await page.getByRole('button', { name: 'Images' }).click();
  await page.getByRole('button', { name: 'Favorites', exact: true }).click();

  const clearFilters = page.getByRole('button', { name: 'Clear filters' });
  await expect(clearFilters).toBeVisible();
  await clearFilters.click();

  await expect(search).toHaveValue('');
  await expect(page.getByRole('button', { name: 'All tools' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Favorites', exact: true })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.getByRole('link', { name: /Image Editor/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Word to PDF/ })).toBeVisible();
});

test('undoes a favorite change', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add Image Editor to favorites' }).click();
  await expect(
    page.getByRole('button', { name: 'Remove Image Editor from favorites' }),
  ).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Undo' }).click();

  await expect(page.getByText('Favorite change undone.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add Image Editor to favorites' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

test('opens and closes the keyboard shortcut modal', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /shortcuts/i }).click();
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeHidden();
});

test('shows a recoverable not-found page for an unknown tool route', async ({ page }) => {
  await page.goto('/tools/not-registered');
  await expect(page.getByRole('heading', { name: 'Tool unavailable' })).toBeVisible();
  await page.getByRole('link', { name: 'Return to all tools' }).click();
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
});

test('shows a loading state while a lazy tool chunk is pending', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.route(/ImageEditorTool.*\.js$/, async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({ response });
  });
  await page.goto('/tools/image-editor');
  await expect(page.getByRole('status', { name: 'Loading Image Editor' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
  await context.close();
});

test('recovers to the catalog when a lazy tool import fails', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.route(/ImageEditorTool.*\.js$/, (route) => route.abort());
  await page.goto('/tools/image-editor');
  await expect(page.getByRole('alert')).toContainText('Image Editor could not be loaded or run.');
  await page.getByRole('link', { name: 'Return to all tools' }).click();
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
  await context.close();
});

test('recovers to the catalog when a loaded tool fails while rendering', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.route(/ImageEditorTool.*\.js$/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'export default function FailedTool() { throw new Error("test rendering failure"); }',
    }),
  );
  await page.goto('/tools/image-editor');
  await expect(page.getByRole('alert')).toContainText('Image Editor could not be loaded or run.');
  await page.getByRole('link', { name: 'Return to all tools' }).click();
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
  await context.close();
});

test('persists theme preference and clears local activity', async ({ page }) => {
  await page.goto('/');
  const theme = page.getByRole('combobox', { name: 'Color theme' });
  await theme.selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#080a12');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await theme.selectOption('system');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(8, 10, 18)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#080a12');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(244, 245, 250)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f4f5fa');
  for (const preset of ['midnight', 'forest', 'rose']) {
    await theme.selectOption(preset);
    await expect(page.locator('html')).toHaveAttribute('data-theme', preset);
    await expect(page.locator('html')).toHaveCSS(
      'color-scheme',
      preset === 'midnight' ? 'dark' : 'light',
    );
  }

  await page.getByRole('link', { name: /Word to PDF/ }).click();
  await page.getByRole('link', { name: /Ultimate Web Tools/ }).click();
  await expect(page.getByRole('region', { name: 'Local activity' })).toContainText('Word to PDF');
  await expect(
    page.getByRole('region', { name: 'Local activity' }).getByRole('listitem'),
  ).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear history' }).focus();
  await page.getByRole('button', { name: 'Clear history' }).press('Enter');
  const clearDialog = page.getByRole('dialog', { name: 'Clear local activity?' });
  await expect(clearDialog).toBeVisible();
  await expect(clearDialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(clearDialog).toBeHidden();
  await expect(page.getByRole('button', { name: 'Clear history' })).toBeFocused();
  await expect(page.getByRole('region', { name: 'Local activity' })).toContainText('Word to PDF');

  await page.getByRole('button', { name: 'Clear history' }).click();
  await page
    .getByRole('dialog', { name: 'Clear local activity?' })
    .getByRole('button', {
      name: 'Clear history',
    })
    .click();
  await expect(page.getByText('Your recent tool activity will appear here.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Clear history' })).toBeDisabled();
});

test('paginates local activity history', async ({ page }) => {
  await page.goto('/');
  const entries = Array.from({ length: 7 }, (_, index) => ({
    id: `entry-${index}`,
    type: 'conversion',
    status: index === 6 ? 'failed' : 'completed',
    toolId: 'image-converter',
    label: `Converted ${index + 1} image${index === 0 ? '' : 's'}`,
    createdAt: new Date(Date.UTC(2026, 9, 31, 12, index)).toISOString(),
    metadata: { format: 'webp', inputCount: index + 1, outputCount: index },
  }));
  await page.evaluate((history) => {
    localStorage.setItem('ultimate-web-tools:history', JSON.stringify(history));
  }, entries);
  await page.reload();

  const activity = page.getByRole('region', { name: 'Local activity' });
  await expect(activity.getByRole('listitem')).toHaveCount(5);
  await expect(activity).toContainText('WEBP conversion');
  await expect(activity).toContainText('2 inputs · 1 output');
  await expect(activity).toContainText('Showing 1–5 of 7 activities');
  await expect(activity.getByRole('button', { name: 'Previous activity page' })).toBeDisabled();
  await activity.getByRole('button', { name: 'Next activity page' }).click();
  await expect(activity.getByRole('listitem')).toHaveCount(2);
  await expect(activity.getByText('Failed')).toBeVisible();
  await expect(activity).toContainText('Showing 6–7 of 7 activities');
  await expect(activity.getByRole('button', { name: 'Next activity page' })).toBeDisabled();
  await activity.getByRole('button', { name: 'Previous activity page' }).click();
  await expect(activity.getByRole('listitem')).toHaveCount(5);
  await expect(activity).toContainText('Showing 1–5 of 7 activities');
});

test('shows offline and restored connectivity status', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(page.getByRole('status')).toContainText('You’re offline.');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.getByRole('status')).toContainText('Connection restored.');
  await context.close();
});

test('waits for confirmation before applying a service worker update', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const serviceWorkerContainer = navigator.serviceWorker;
    Object.defineProperty(serviceWorkerContainer, 'getRegistration', {
      configurable: true,
      value: async () => ({
        waiting: {
          postMessage: (message: { type: string }) => {
            sessionStorage.setItem('test-update-message', message.type);
            queueMicrotask(() =>
              serviceWorkerContainer.dispatchEvent(new Event('controllerchange')),
            );
          },
        },
      }),
    });
  });
  await page.goto('/tools/image-editor');
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'one-pixel.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from('R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=', 'base64'),
  });
  await expect(page.locator('canvas[aria-label="Preview of one-pixel.gif"]')).toBeVisible();
  await page.getByRole('button', { name: 'Rotate right' }).click();
  await page.evaluate(() => window.dispatchEvent(new Event('app:updateavailable')));

  const updateBanner = page.getByRole('status').filter({ hasText: 'An app update is ready.' });
  await expect(updateBanner).toBeVisible();
  await page.getByRole('button', { name: 'Review update' }).click();
  const updateDialog = page.getByRole('dialog', { name: 'Update the app?' });
  await expect(updateDialog).toBeVisible();
  await expect(updateDialog).toContainText(
    'Export your image first, or confirm to discard its unexported changes.',
  );
  await updateDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(updateDialog).toBeHidden();
  await expect(page.locator('canvas[aria-label="Preview of one-pixel.gif"]')).toBeVisible();
  await expect(updateBanner).toBeVisible();

  await page.getByRole('button', { name: 'Review update' }).click();
  const navigation = page.waitForNavigation({ waitUntil: 'domcontentloaded' });
  await page
    .getByRole('dialog', { name: 'Update the app?' })
    .getByRole('button', {
      name: 'Update now',
    })
    .click();
  await navigation;

  expect(await page.evaluate(() => sessionStorage.getItem('test-update-message'))).toBe(
    'SKIP_WAITING',
  );
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Choose files' })).toBeVisible();
  await expect(page.locator('canvas[aria-label="Preview of one-pixel.gif"]')).toHaveCount(0);
  await context.close();
});

test('reports when a confirmed service worker update is no longer waiting', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator.serviceWorker, 'getRegistration', {
      configurable: true,
      value: async () => ({ waiting: null }),
    });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  await page.evaluate(() => window.dispatchEvent(new Event('app:updateavailable')));
  await expect(page.getByRole('button', { name: 'Review update' })).toBeVisible();
  await page.getByRole('button', { name: 'Review update' }).click();
  await page
    .getByRole('dialog', { name: 'Update the app?' })
    .getByRole('button', {
      name: 'Update now',
    })
    .click();

  await expect(page.getByRole('alert')).toContainText(
    'The waiting update is no longer available. Reload later to check again.',
  );
  await expect(page.getByRole('dialog', { name: 'Update the app?' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review update' })).toBeVisible();
  await context.close();
});

test('explains unavailable Canvas support and disables image selection', async ({ browser }) => {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: () => null,
    });
  });
  await page.goto('/tools/image-editor');

  await expect(page.getByRole('alert')).toContainText('does not support Canvas 2D');
  await expect(page.getByRole('button', { name: 'Choose files' })).toBeDisabled();
  await context.close();
});

test('warns before navigating away from unexported image edits', async ({ page }) => {
  await page.goto('/tools/image-editor');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'one-pixel.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from('R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=', 'base64'),
  });
  await expect(page.locator('canvas[aria-label="Preview of one-pixel.gif"]')).toBeVisible();
  await page.getByRole('button', { name: 'Rotate right' }).click();

  const unsavedDialog = page.getByRole('dialog', { name: 'Leave with unsaved changes?' });
  await page.getByRole('link', { name: /Ultimate Web Tools/ }).click();
  await expect(unsavedDialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(unsavedDialog).toBeHidden();
  await expect(page.locator('canvas[aria-label="Preview of one-pixel.gif"]')).toBeVisible();

  await page.getByRole('link', { name: /Ultimate Web Tools/ }).click();
  await unsavedDialog.getByRole('button', { name: 'Leave page' }).click();
  await expect(page.getByRole('heading', { name: 'What do you need to get done?' })).toBeVisible();
});

test('keeps discovery and tool controls usable on a narrow reduced-motion viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('searchbox', { name: 'Search tools' })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    )
    .toBe(true);
  await expect(page.getByRole('button', { name: 'Add Image Editor to favorites' })).toHaveCSS(
    'width',
    '44px',
  );
  expect(
    await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches),
  ).toBe(true);

  await page.goto('/tools/video-downloader');
  await expect(page.getByLabel('Website or video URL', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inspect link' })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    )
    .toBe(true);
});

test('validates YouTube URLs locally without requesting remote metadata', async ({ page }) => {
  const metadataRequests: string[] = [];
  page.on('request', (request) => {
    if (/youtube\.com\/oembed|i\.ytimg\.com/.test(request.url())) {
      metadataRequests.push(request.url());
    }
  });
  await page.goto('/tools/video-downloader');
  await expect(page.locator('.video-privacy-note')).toContainText(
    'No link is sent to YouTube for metadata.',
  );
  await page
    .getByLabel('Website or video URL', { exact: true })
    .fill('https://www.youtube.com/watch?v=example');
  await page.getByRole('button', { name: 'Inspect link' }).click();
  await expect(page.getByRole('heading', { name: 'Link validated' })).toBeVisible();
  expect(metadataRequests).toEqual([]);
});

test('non-YouTube link validation does not remain in a loading state', async ({ page }) => {
  await page.goto('/tools/video-downloader');
  await page
    .getByLabel('Website or video URL', { exact: true })
    .fill('https://www.tiktok.com/@creator/video/12345');
  await page.getByRole('button', { name: 'Inspect link' }).click();
  await expect(page.getByRole('heading', { name: 'Link validated' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inspect link' })).toBeEnabled();
});

test('checks official-domain matches and warns about lookalikes and unresolved short links', async ({
  page,
}) => {
  const destinationRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname === 'www.roblox.com') {
      destinationRequests.push(request.url());
    }
  });

  await page.goto('/tools/video-downloader');
  const input = page.getByLabel('Website or video URL', { exact: true });
  await input.fill('https://www.roblox.com/login');
  await page.getByRole('button', { name: 'Inspect link' }).click();
  await expect(page.getByText('Known official domain match: Roblox')).toBeVisible();
  await expect(page.getByText(/does not verify the page, account, or content/i)).toBeVisible();
  expect(destinationRequests).toEqual([]);

  await input.fill('https://roblox-login.example/sign-in');
  await page.getByRole('button', { name: 'Inspect link' }).click();
  await expect(page.getByText('Caution: URL warning indicators found')).toBeVisible();
  await expect(page.getByText(/does not match its listed official domain/i)).toBeVisible();

  await input.fill('https://bit.ly/example');
  await page.getByRole('button', { name: 'Inspect link' }).click();
  await expect(
    page.getByText(/Shortened link: its destination has not been resolved/i),
  ).toBeVisible();
  await expect(page.getByText(/no antivirus scan, live reputation lookup/i)).toBeVisible();

  const downloader = page.getByRole('region', { name: 'Download a video' });
  await downloader.getByLabel('Direct video URL').fill('https://bit.ly/hidden.mp4');
  await expect(
    downloader.getByText(/Shortened link: its destination has not been resolved/i),
  ).toBeVisible();
});

test('loads the app shell and tool route offline after the first visit', async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cachedImageTool = await page.evaluate(async () => {
    const cache = await caches.open('ultimate-web-tools-v2');
    const cachedPaths = (await cache.keys()).map((request) => new URL(request.url).pathname);
    const imageToolPath = cachedPaths.find((path) => /\/ImageEditorTool-.*\.js$/.test(path));
    return imageToolPath ? { imageToolPath, cached: !!(await cache.match(imageToolPath)) } : null;
  });
  expect(cachedImageTool?.cached).toBe(true);
  await page.evaluate(() => fetch('/uncached-private-resource'));
  const arbitraryResourceWasNotCached = await page.evaluate(async () => {
    const cache = await caches.open('ultimate-web-tools-v2');
    return !(await cache.match('/uncached-private-resource'));
  });
  expect(arbitraryResourceWasNotCached).toBe(true);
  await context.setOffline(true);
  const cachedImageToolAvailableOffline = await page.evaluate(async (path) => {
    if (!path) return false;
    try {
      return (await fetch(path)).ok;
    } catch {
      return false;
    }
  }, cachedImageTool?.imageToolPath ?? null);
  expect(cachedImageToolAvailableOffline).toBe(true);
  await page.goto('/tools/image-editor');
  await expect(page.getByRole('heading', { name: 'Edit images privately' })).toBeVisible();
  await expect(page.getByRole('button', { name: /choose files/i })).toBeVisible();

  await context.close();
});
