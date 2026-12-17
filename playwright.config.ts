import { defineConfig, devices } from '@playwright/test';

/**
 * Runs the built apps against the local infrastructure: `npm run build` first.
 * `E2E_WEB_PORT` serves the web app on another port when 3000 is taken; the API stays on 3001.
 */
const webPort = process.env.E2E_WEB_PORT ?? '3000';
const origin = `http://localhost:${webPort}`;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: origin, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'npm run start -w @futuretech/api',
      // Every browser request reaches the API through the web proxy, i.e. from one address.
      env: { RATE_LIMIT_PER_MINUTE: '5000', APP_ORIGIN: origin },
      url: 'http://localhost:3001/api/v1/health/live',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `npm run start -w @futuretech/web -- -p ${webPort}`,
      env: { APP_ORIGIN: origin },
      url: origin,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
