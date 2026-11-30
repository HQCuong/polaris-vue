import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { expect, test as setup } from '@playwright/test'
import { STORAGE_STATE } from '../playwright.config'
import { adminStoreUrl, requireEnv } from './env'

// Opens the admin in a headed browser and waits for a human to log in. Only the
// browser's session (cookies and storage) is saved, to e2e/admin/.auth/state.json,
// which is gitignored. No credentials are read, typed or stored by this file.
setup('log in to the Shopify admin and save the session', async ({ page }) => {
  setup.setTimeout(15 * 60_000)
  const env = requireEnv({ needHandle: false })
  const storeUrl = adminStoreUrl(env)

  await page.goto(storeUrl)
  console.log(`\nLog in to ${storeUrl} in the browser window. Waiting up to 15 minutes...\n`)

  // Logged in when the admin of the store has loaded (not accounts.shopify.com).
  await expect
    .poll(() => page.url(), { timeout: 15 * 60_000, intervals: [1_000] })
    .toMatch(new RegExp(`^https://admin\\.shopify\\.com/store/${env.store}(/|$|\\?)`))
  await page.waitForLoadState('load')

  mkdirSync(dirname(STORAGE_STATE), { recursive: true })
  await page.context().storageState({ path: STORAGE_STATE })
  console.log(`Saved the admin session to ${STORAGE_STATE}`)
})
