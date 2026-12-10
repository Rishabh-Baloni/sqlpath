import { defineConfig, devices } from '@playwright/test';

const PORT = 3123;

// Tests run against the exported production build, not the dev server.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 2,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: 'npm run build && npm start',
    url: `http://127.0.0.1:${PORT}`,
    env: { PORT: String(PORT) },
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    // Viewport and touch emulation only; this is not testing on a phone.
    { name: 'mobile-emulation', use: devices['Pixel 7'], grep: /@mobile/ },
  ],
});
