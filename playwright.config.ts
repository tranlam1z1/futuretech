import { defineConfig, devices } from '@playwright/test';

/** Runs the built apps against the local infrastructure: `npm run build` first. */
export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'npm run start -w @futuretech/api',
      // Every browser request reaches the API through the web proxy, i.e. from one address.
      env: { RATE_LIMIT_PER_MINUTE: '5000' },
      url: 'http://localhost:3001/api/v1/health/live',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run start -w @futuretech/web',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
