import { defineConfig, devices } from '@playwright/test'

// E2E tests run against a dedicated SQLite database so user/personal data
// in data/ascension.db is never touched by test runs.
// The dev server is started manually with ASCENSION_DB_PATH=data/ascension-e2e.db
// so Playwright reuses the existing server (reuseExistingServer).

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: { baseURL: 'http://127.0.0.1:3000', trace: 'retain-on-failure' },
  // webServer is intentionally commented out: the dev server is started
  // manually with ASCENSION_DB_PATH=data/ascension-e2e.db so Playwright
  // reuses the existing server (reuseExistingServer).
  // webServer: {
  //   command: 'npm run dev',
  //   url: 'http://127.0.0.1:3000',
  //   reuseExistingServer: true,
  //   env: { ...process.env, ASCENSION_DB_PATH: 'data/ascension-e2e.db' },
  // },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
