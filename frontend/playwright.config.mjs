import { defineConfig } from '@playwright/test';

const WEB = 3100, API = 5055;
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${WEB}`,
    viewport: { width: 1200, height: 900 },
    // PW_CHROME_PATH is only for special setups; normally `npx playwright install chromium` is enough
    // Uses the normal Chromium (not the extra "headless shell" download, which needs more disk space)
    ...(process.env.PW_CHROME_PATH ? {} : { channel: 'chromium' }),
    launchOptions: process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH, args: ['--no-sandbox'] } : {},
  },
  webServer: [
    { command: 'node tests/e2e/mock-api.mjs', url: `http://localhost:${API}/api/posts`, reuseExistingServer: true, env: { MOCK_PORT: String(API) } },
    { command: `npx next dev -p ${WEB}`, url: `http://localhost:${WEB}`, reuseExistingServer: true, timeout: 180_000,
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${API}` } },
  ],
});
