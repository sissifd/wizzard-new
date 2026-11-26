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
    {
      // Placeholder project for VITE_FEATURE_FERTIGMELDUNG=1 E2E tests (Increment 2).
      // The webServer for this project would need a separate build with the flag set to '1'.
      // Currently matches no test files — added so the config signals intent and is ready.
      name: 'fertigmeldung-flag1',
      testMatch: '**/fertigmeldung-flag1.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
