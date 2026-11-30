import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'
import { ACTION_TIMEOUT, NAVIGATION_TIMEOUT, VIEWPORT, browserMode } from './tests/browser'

// Local only: this suite needs a logged-in Shopify admin and a running `shopify app dev`,
// so no CI workflow runs it. See README.md.

const envFile = fileURLToPath(new URL('.env', import.meta.url))
if (existsSync(envFile)) process.loadEnvFile(envFile)

// Attached to your own Chrome (E2E_CHROME, see tests/browser.ts), a failure screenshot, or
// the page snapshot that Playwright adds to error-context.md (taken from the first tab of
// the context), could show your other tabs, so both are off in that mode. The suite also
// refuses to attach if traces or screenshots get turned on (--trace, UI mode, an editor).
const attached = browserMode().kind === 'attach'
if (attached) process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1'

export default defineConfig({
  testDir: './tests',
  // The admin is slow and shared, and all tests reuse one tab: one worker, in order.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    // Launched browser only. Installed Google Chrome by default, without the automation
    // switch: Shopify's login page tends to refuse the automation flavour of the browser.
    // E2E_BROWSER_CHANNEL=chromium uses Playwright's bundled Chromium instead.
    channel: process.env.E2E_BROWSER_CHANNEL || 'chrome',
    launchOptions: {
      ignoreDefaultArgs: ['--enable-automation'],
      args: ['--disable-blink-features=AutomationControlled'],
    },
    viewport: VIEWPORT,
    // Headed: the login needs a human, and the admin is an interactive site.
    headless: false,
    actionTimeout: ACTION_TIMEOUT,
    navigationTimeout: NAVIGATION_TIMEOUT,
    // The browser context is shared by all tests (tests/fixtures.ts), so per-test traces
    // and videos don't apply.
    trace: 'off',
    video: 'off',
    screenshot: attached ? 'off' : 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts$/ },
    { name: 'admin', testMatch: /\.spec\.ts$/ },
  ],
})
