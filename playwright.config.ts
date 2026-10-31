import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command: 'npm run build && npm run preview -- --host 0.0.0.0',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'firefox-resource',
      testMatch: '**/resource.spec.ts',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit-resource',
      testMatch: '**/resource.spec.ts',
      use: { ...devices['Desktop Safari'] },
    },
  ],
});
