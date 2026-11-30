import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests.
 *  - `e2e/preview.spec.ts` runs against the design preview (in-browser mock backend), so it
 *    works anywhere without credentials. It exercises UI flows, not database security.
 *  - Database security is covered by `npm run test:rls`.
 *  - Full-stack flows against a real Supabase project are listed in docs/testing.md.
 *
 * Browser: set PW_CHANNEL=msedge or chrome to reuse an installed browser, otherwise run
 * `npx playwright install chromium` once.
 */
const channel = process.env.PW_CHANNEL;

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  // The dev server compiles lazy routes on first request; allow for a cold start.
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5174',
    trace: 'retain-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 1024 },
        ...(channel ? { channel } : {}),
      },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'], ...(channel ? { channel } : {}) } },
  ],
  webServer: {
    command: 'npm run dev:preview -- --port 5174 --strictPort',
    url: 'http://localhost:5174',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
