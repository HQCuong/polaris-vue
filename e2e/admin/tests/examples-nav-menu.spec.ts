import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { note, openExample, setMock, toast } from './examples'
import { adminStoreUrl } from './env'
import { EXAMPLE_PARAM } from '../src/examples-host/hosts'

// The examples of docs/app-bridge/nav-menu.md, run as the docs show them
// (src/examples/nav-menu/). The first two are a whole app (App.vue and router.ts): the
// harness mounts them in place of its own app when the admin URL has ?e2e-example=<id>.
// The pages their router imports (./pages/*.vue) are harness stubs; the docs do not show them.

/** A link of the app's nav in the admin sidebar, by the app route it points to. */
const navLink = (page: Page, route: string) => page.locator(`a[href*="/apps/"][href$="${route}"]`)

test.describe('docs examples: nav-menu.md', () => {
  test.describe('#example-app-nav-routes', () => {
    test.beforeEach(async ({ admin }) => {
      await admin.load('app', `${EXAMPLE_PARAM}=nav-menu/example-app-nav-routes`)
      await expect(admin.app.locator('s-app-nav'), 'the example app is mounted').toHaveCount(1)
    })
    test.afterEach(async ({ admin }) => {
      await admin.load('/')
    })

    test('the links rendered from the route table show in the admin sidebar', async ({ admin }) => {
      const { app, page } = admin
      await expect(navLink(page, '/app/templates')).toHaveText('Templates')
      await expect(navLink(page, '/app/settings')).toHaveText('Settings')
      await expect(app.getByTestId('example-page')).toHaveText('HomePage')
    })

    test('a sidebar link opens its route', async ({ admin }, testInfo) => {
      const { app, page } = admin
      const loadId = await app.getByTestId('load-id').textContent()
      await navLink(page, '/app/templates').click()
      await expect(page).toHaveURL(/\/app\/templates(\?|$)/)
      await expect(app.getByTestId('route-path')).toHaveText('/app/templates')
      await expect(app.getByTestId('example-page')).toHaveText('TemplatesPage')
      // The admin reloaded the app on an s-app-nav item click on 2026-12-01
      // (tests/app-nav.spec.ts); record what it does here.
      const reloaded = (await app.getByTestId('load-id').textContent()) !== loadId
      note(testInfo, 's-app-nav click', reloaded ? 'the admin reloaded the app' : 'no reload')
    })
  })

  test.describe('#example-nav-menu-routes', () => {
    test.beforeEach(async ({ admin }) => {
      await admin.load('app', `${EXAMPLE_PARAM}=nav-menu/example-nav-menu-routes`)
      await expect(admin.app.getByTestId('example-page'), 'the example app is mounted').toHaveText(
        'HomePage',
      )
    })
    test.afterEach(async ({ admin }) => {
      await admin.load('/')
    })

    test('RouterLink children show in the sidebar and navigate without reloading the app', async ({
      admin,
    }) => {
      const { app, page } = admin
      const loadId = await app.getByTestId('load-id').textContent()
      await expect(navLink(page, '/app/settings')).toHaveText('Settings')
      await navLink(page, '/app/templates').click()
      await expect(app.getByTestId('route-path')).toHaveText('/app/templates')
      await expect(app.getByTestId('example-page')).toHaveText('TemplatesPage')
      // "Vue Router handles the navigation without reloading the app"
      await expect(app.getByTestId('load-id')).toHaveText(loadId ?? '')
      await expect(page).toHaveURL(/\/app\/templates(\?|$)/)
    })
  })

  test.describe('#example-admin-links', () => {
    const ID = 'nav-menu/example-admin-links'

    test('shopify: links with target="_top" open admin pages', async ({ admin }) => {
      const { app, page } = admin
      const store = adminStoreUrl(admin.env)
      await openExample(admin, ID)
      // "an index page such as shopify://admin/orders"
      await app.getByRole('link', { name: 'Orders', exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`^${store}/orders`))

      await openExample(admin, ID)
      // "or a resource by appending the resource ID" ('gid://shopify/Product/123' → '123')
      await app.getByRole('link', { name: 'View in Shopify admin', exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`^${store}/products/123`))

      // Back to the app, so that the suite can read its errors.
      await admin.load('/')
    })

    test('target="_blank" opens the external URL in a new tab, and the admin stays open', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      const popup = page.context().waitForEvent('page')
      // help.example.com does not exist, so the tab shows an error page; the request it
      // makes tells where it went.
      const request = page
        .context()
        .waitForEvent('request', (r) => r.url().startsWith('https://help.example.com'))
      await app.getByRole('link', { name: 'Help center', exact: true }).click()
      const tab = await popup
      await request
      await tab.close()
      await expect(app.getByTestId('route-path')).toHaveText(`/examples/${ID}`)
    })
  })

  test.describe('#example-navigate-from-code', () => {
    const ID = 'nav-menu/example-navigate-from-code'

    test('router.push() after the request opens the new record, and the admin address bar follows', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await app.locator('s-button', { hasText: 'Create template' }).click()
      await expect(app.getByTestId('route-path')).toHaveText('/app/templates/mock-template-1')
      // "router.push() uses history.pushState(), which App Bridge follows."
      await expect(page).toHaveURL(/\/app\/templates\/mock-template-1$/)
    })

    test('a failed request shows the error toast and stays on the page', async ({ admin }) => {
      const { app } = admin
      await openExample(admin, ID)
      await setMock(admin, { failNext: 1 })
      await app.locator('s-button', { hasText: 'Create template' }).click()
      await expect(toast(admin, 'Could not create the template')).toBeVisible()
      await expect(app.getByTestId('route-path')).toHaveText(`/examples/${ID}`)
    })
  })
})
