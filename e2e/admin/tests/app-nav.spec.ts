import { expect, test } from './fixtures'
import { APP_NAV_PARAM } from '../src/scenarios'

// <s-app-nav> with <s-link> children, as Shopify documents app navigation, and Vue Router in
// history mode. App.vue renders it instead of NavMenu when the admin page is loaded with
// ?e2e-nav=s-app-nav (the admin passes the query on to the app), so each test loads the app
// that way and reloads it without the parameter afterwards.

test.describe('s-app-nav', () => {
  test.beforeEach(async ({ admin }) => {
    await admin.load('nav-menu', `${APP_NAV_PARAM}=s-app-nav`)
    await expect(
      admin.app.locator('s-app-nav'),
      'the admin passed ?e2e-nav=s-app-nav on to the app',
    ).toHaveCount(1)
  })

  test.afterEach(async ({ admin }) => {
    await admin.load('/')
  })

  test('s-app-nav links show in the admin sidebar', async ({ admin }) => {
    await expect(admin.page.getByRole('link', { name: 'E2E Save bar', exact: true })).toBeVisible()
    await expect(admin.page.getByRole('link', { name: 'E2E Modal', exact: true })).toBeVisible()
  })

  // Shopify's app nav reference: "If your app's client-side router handles the click, then
  // the navigation happens without a full page reload. Otherwise, the Shopify admin reloads
  // your app at the route." With Vue Router (createWebHistory) the admin reloads the app at
  // the route (seen 2026-12-01 and 2026-12-09). These tests pin that, so a change shows up.
  test('an s-app-nav link opens its route; the admin reloads the app to do so', async ({
    admin,
  }) => {
    const { app, page } = admin
    const loadId = await app.getByTestId('load-id').textContent()
    await page.getByRole('link', { name: 'E2E Save bar', exact: true }).click()
    await expect(app.getByTestId('route-path')).toHaveText('/save-bar')
    await expect(app.getByRole('heading', { name: 'SaveBar' })).toBeVisible()
    await expect(app.getByTestId('load-id'), 'a new page load').not.toHaveText(loadId ?? '')
  })

  test('browser back after an s-app-nav navigation returns to the previous route', async ({
    admin,
  }) => {
    const { app, page } = admin
    await page.getByRole('link', { name: 'E2E Title bar', exact: true }).click()
    await expect(app.getByTestId('route-path')).toHaveText('/title-bar')
    await page.evaluate(() => history.back())
    await expect(app.getByTestId('route-path')).toHaveText('/nav-menu')
  })
})
