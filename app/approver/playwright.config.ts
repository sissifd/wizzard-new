import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://localhost:5174',
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: 'npm start',
      cwd: '../..',
      url: 'http://localhost:4004',
      env: { FL_MOCK: 'true', PATH: process.env.PATH ?? '' },
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'npm run build && npm run preview',
      cwd: '.',
      url: 'http://localhost:5174',
      env: {
        VITE_GALLERY: '1',
        VITE_FEATURE_FERTIGMELDUNG: '0',
        PATH: process.env.PATH ?? '',
      },
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
