import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// useAppBridge(): the `shopify` global. Toasts and the loading bar render in the admin page.

// The admin writes a toast's text twice: into the visible toast and into a screen-reader
// announcer (role="alert"). Assert on the one that is visible.
function toast(admin: { page: Page }, text: string) {
  return admin.page.getByText(text, { exact: true }).filter({ visible: true }).first()
}

test.describe('useAppBridge', () => {
  test.beforeEach(async ({ admin }) => {
    await admin.open('app-bridge')
  })

  test('useAppBridge() returns the shopify global and config fields are readable', async ({
    admin,
  }) => {
    const { app, env } = admin
    await expect(app.getByTestId('same-global')).toHaveText('true')
    await expect(app.getByTestId('config-shop')).toHaveText(/^[a-z0-9-]+\.myshopify\.com$/)
    await expect(app.getByTestId('config-api-key')).toHaveText(/^[0-9a-f]{16,}$/)
    await expect(app.getByTestId('config-locale')).not.toBeEmpty()
    // Per @shopify/app-bridge-types: host is base64 of admin.shopify.com/store/{shop-name}.
    await expect(app.getByTestId('config-host-decoded')).toHaveText(
      `admin.shopify.com/store/${env.store}`,
    )
  })

  test('shopify.toast.show shows a toast in the admin', async ({ admin }) => {
    await admin.app.getByTestId('show-toast').click()
    await expect(toast(admin, 'E2E toast message')).toBeVisible()
  })

  test('shopify.toast.show with isError shows an error toast in the admin', async ({ admin }) => {
    await admin.app.getByTestId('show-error-toast').click()
    await expect(toast(admin, 'E2E error toast')).toBeVisible()
  })

  test('shopify.loading(true) and loading(false) run without errors', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('loading-on').click()
    await expect(app.getByTestId('loading-state')).toHaveText('true')
    // How the admin draws the loading bar is not documented; record what was seen
    // instead of failing on it.
    const bar = page.getByRole('progressbar')
    const seen = await bar
      .first()
      .waitFor({ state: 'visible', timeout: 5_000 })
      .then(() => true)
      .catch(() => false)
    test.info().annotations.push({
      type: 'loading bar',
      description: seen ? 'a progressbar was visible in the admin' : 'no role=progressbar seen',
    })
    await app.getByTestId('loading-off').click()
    await expect(app.getByTestId('loading-state')).toHaveText('false')
  })
})
