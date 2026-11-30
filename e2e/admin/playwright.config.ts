import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

// Local only: this suite needs a logged-in Shopify admin session and a running
// `shopify app dev`, so no CI workflow runs it. See README.md.

const envFile = fileURLToPath(new URL('.env', import.meta.url))
if (existsSync(envFile)) process.loadEnvFile(envFile)

export const STORAGE_STATE = fileURLToPath(new URL('.auth/state.json', import.meta.url))

const channel = process.env.E2E_BROWSER_CHANNEL || undefined

export default defineConfig({
  testDir: './tests',
  // The admin is slow and shared: one worker, no parallel tests.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    channel,
    viewport: { width: 1440, height: 900 },
    // Headed by default: the admin is an interactive site, and a human may need to see it.
    headless: process.env.E2E_HEADLESS === '1',
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /auth\.setup\.ts$/,
      use: { headless: false },
    },
    {
      name: 'admin',
      testMatch: /\.spec\.ts$/,
      // Missing until `npm run e2e:login` has run; the `admin` fixture then says so.
      use: { storageState: existsSync(STORAGE_STATE) ? STORAGE_STATE : undefined },
    },
  ],
})
