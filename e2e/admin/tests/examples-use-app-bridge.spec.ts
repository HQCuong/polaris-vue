import { expect, test } from './fixtures'
import {
  mockCalls,
  mockRequests,
  note,
  openExample,
  sawProgressbar,
  toast,
} from './examples'
import { EXAMPLE_PARAM } from '../src/examples-host/hosts'

// The examples of docs/app-bridge/use-app-bridge.md, run as the docs show them
// (src/examples/use-app-bridge/). `/api/*` is answered by the harness's mock API
// (mock-api.ts). Several examples need what the harness lacks (products in the store,
// optional scopes, a Support link extension, Shopify Mobile, a camera, Sidekick, a theme app
// extension): for those, the test checks that the example mounts and runs without an error
// (every test fails on a recorded app error, tests/fixtures.ts) and records what the admin
// showed as an annotation. The loading indicator is a thin bar at the top edge of the admin
// page (seen in a screenshot on 2026-12-09) that has no role="progressbar", so it is recorded,
// not asserted. It does not claim the behaviour that could not be reached.

const at = (anchor: string): string => `use-app-bridge/${anchor}`

test.describe('docs examples: use-app-bridge.md', () => {
  test('#example-resource-picker: the picker opens, and cancelling keeps the current bundle', async ({
    admin,
  }, testInfo) => {
    const { app, page } = admin
    await openExample(admin, at('example-resource-picker'))
    await expect(app.getByText('No products yet.')).toBeVisible()
    await app.locator('s-button', { hasText: 'Select products' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog, 'the resource picker opened').toBeVisible()
    note(testInfo, 'resource picker', (await dialog.innerText()).replace(/\s+/g, ' ').slice(0, 300))
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(dialog).toBeHidden()
    // "The picker returns undefined when the merchant cancels": the bundle is unchanged.
    await expect(app.getByText('No products yet.')).toBeVisible()
  })

  test.describe('#example-picker', () => {
    test("the picker lists the app's records under its heading and headers", async ({
      admin,
    }, testInfo) => {
      const { app, page } = admin
      await openExample(admin, at('example-picker'))
      const button = app.locator('s-button')
      await expect(button).toHaveText(/Choose templates \(0\)/)
      await button.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog, 'the picker opened').toBeVisible()
      note(testInfo, 'picker', (await dialog.innerText()).replace(/\s+/g, ' ').slice(0, 400))
      for (const text of ['Select templates', 'Template', 'Created by', 'Times used', 'Back in stock', 'Draft']) {
        await expect(
          dialog.getByText(text, { exact: true }).filter({ visible: true }).first(),
        ).toBeVisible()
      }
      // "resolves to a picker whose `selected` promise resolves to the chosen ids"
      await dialog.getByText('Welcome', { exact: true }).filter({ visible: true }).first().click()
      await dialog.getByRole('button', { name: 'Select', exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(button).toHaveText(/Choose templates \(1\)/)
    })

    test('cancelling the picker keeps the choice', async ({ admin }) => {
      const { app, page } = admin
      await openExample(admin, at('example-picker'))
      const button = app.locator('s-button')
      await button.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      // "undefined when the merchant cancels"
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(dialog).toBeHidden()
      await expect(button).toHaveText(/Choose templates \(0\)/)
    })
  })

  test.describe('#example-toast', () => {
    test('the success toast has an Undo action, which restores and shows a second toast', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, at('example-toast'))
      await app.locator('s-button', { hasText: 'Archive order' }).click()
      await expect(toast(admin, 'Order archived')).toBeVisible()
      // "action buttons in toasts for quick follow-up actions like undoing changes"
      await page.getByRole('button', { name: 'Undo', exact: true }).click()
      await expect(toast(admin, 'Order restored')).toBeVisible()
      // onAction calls toast.hide(toastId).
      await expect(toast(admin, 'Order archived')).toBeHidden()
      expect(await mockCalls(admin)).toEqual([
        'POST /api/orders/gid://shopify/Order/1001/archive',
        'POST /api/orders/gid://shopify/Order/1001/unarchive',
      ])
    })

    test('a failed request shows the error toast', async ({ admin }) => {
      const { app } = admin
      await openExample(admin, at('example-toast'), { failNext: 1 })
      await app.locator('s-button', { hasText: 'Archive order' }).click()
      await expect(toast(admin, 'Could not archive the order')).toBeVisible()
    })
  })

  test.describe('#example-loading', () => {
    test('loading(true) around the request, then the report shows', async ({ admin }, testInfo) => {
      const { app } = admin
      // The mock API waits, so that the indicator has time to show.
      await openExample(admin, at('example-loading'), { delayMs: 4000 })
      // "shopify.loading(true) shows the loading indicator in the admin header". Its DOM is
      // not documented; record whether a progressbar was seen instead of failing on it.
      const seen = await sawProgressbar(admin)
      note(testInfo, 'loading bar', seen ? 'a progressbar was visible' : 'no role=progressbar seen')
      await expect(app.getByText('12 orders, $340.00')).toBeVisible()
    })

    test('a failed request shows the error toast', async ({ admin }) => {
      await openExample(admin, at('example-loading'), { failNext: 1 })
      await expect(toast(admin, 'Could not load the report')).toBeVisible()
    })
  })

  test.describe('#example-loading-route-change', () => {
    const ID = at('example-loading-route-change')

    test.afterEach(async ({ admin }) => {
      await admin.load('/')
    })

    test('the guards run around a lazy-loaded route without errors', async ({ admin }, testInfo) => {
      // showLoadingDuringNavigation(router) runs at startup with ?e2e-example=<id> (main.ts).
      await admin.load(`examples/${ID}`, `${EXAMPLE_PARAM}=${ID}`)
      const frame = await admin.appFrame()
      // A route whose component takes 3 seconds to load (src/examples-host/hosts.ts).
      await frame.evaluate((path) => void window.e2eRouter?.push(path), `/examples/${ID}/slow`)
      const seen = await sawProgressbar(admin, 2_500)
      note(testInfo, 'loading bar', seen ? 'a progressbar was visible' : 'no role=progressbar seen')
      await expect(admin.app.getByTestId('route-path')).toHaveText(`/examples/${ID}/slow`)
      await expect(admin.app.getByTestId('stub-page')).toBeVisible()
    })
  })

  test('#example-authenticated-fetch: fetch() to the app carries a bearer token; the WebSocket has no server', async ({
    admin,
  }, testInfo) => {
    const { app } = admin
    await openExample(admin, at('example-authenticated-fetch'))
    await expect(app.getByText('#1001')).toBeVisible()
    const request = (await mockRequests(admin)).find((r) => r.path === '/api/orders')
    // App Bridge "automatically includes the ID token in the Authorization header for
    // requests to your app's domain".
    expect(request?.bearer, 'GET /api/orders had an Authorization: Bearer header').toBe(true)
    note(
      testInfo,
      'not covered',
      'idToken() resolved (no app error), but wss://your-app.example.com does not exist: live orders were not observed',
    )
  })

  test('#example-config: shows the price and the shop from shopify.config', async ({ admin }) => {
    const { app, env } = admin
    await openExample(admin, at('example-config'))
    // "shop is the permanent .myshopify.com domain"
    await expect(app.locator('s-text')).toHaveText(new RegExp(`1.?234.* on ${env.store}\\.myshopify\\.com$`))
  })

  test.describe('#example-admin-action', () => {
    test('run() shows the success toast', async ({ admin }) => {
      const { app } = admin
      await openExample(admin, at('example-admin-action'), { delayMs: 1500 })
      const button = app.locator('s-button')
      await button.click()
      // "pending drives the button's own loading prop."
      await expect(button).toHaveJSProperty('loading', true)
      await expect(toast(admin, 'Product duplicated')).toBeVisible()
      await expect(button).toHaveJSProperty('loading', false)
      expect(await mockCalls(admin)).toEqual(['POST /api/products/gid://shopify/Product/1/duplicate'])
    })

    test('run() shows the error toast when the action throws', async ({ admin }) => {
      const { app } = admin
      await openExample(admin, at('example-admin-action'), { failNext: 1 })
      await app.locator('s-button').click()
      await expect(toast(admin, 'Could not duplicate the product')).toBeVisible()
    })
  })

  test('#example-optional-scopes: scopes.query() runs and the banner shows for a scope that is not granted', async ({
    admin,
  }, testInfo) => {
    const { app } = admin
    await openExample(admin, at('example-optional-scopes'))
    // The harness app has no scopes, so write_discounts is not granted.
    await expect(app.locator('s-banner')).toBeVisible()
    await expect(app.locator('s-banner')).toContainText('Allow the app to create discounts')
    note(
      testInfo,
      'not covered',
      'scopes.request(): write_discounts is not declared as optional in the harness app, so Allow was not clicked',
    )
  })

  test("#example-intents: Create discount opens the admin's discount screen; closing it shows no toast", async ({
    admin,
  }, testInfo) => {
    const { app, page } = admin
    await openExample(admin, at('example-intents'))
    await app.locator('s-button', { hasText: 'Create discount' }).click()
    // 'create:shopify/Discount' with data.type 'amount-off-product'.
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('Create discount', { exact: true }).first()).toBeVisible()
    await expect(dialog.getByText('Amount off products', { exact: true }).first()).toBeVisible()
    // Closing the workflow gives code 'closed': the example shows neither toast.
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await page.waitForTimeout(1_500)
    await expect(toast(admin, 'Discount created')).toBeHidden()
    note(
      testInfo,
      'not covered',
      "finishing the discount (code 'ok'), and Edit product: the dev store has no product",
    )
  })

  test('#example-review-request: askForReview() resolves and logs why no modal showed', async ({
    admin,
  }, testInfo) => {
    const { app, page } = admin
    await openExample(admin, at('example-review-request'))
    const messages: string[] = []
    const listen = (message: { text(): string }): void => void messages.push(message.text())
    page.on('console', listen)
    await app.getByTestId('ask-for-review').click()
    await expect(app.getByTestId('ask-for-review-calls')).toHaveText('1')
    page.off('console', listen)
    const reason = messages.find((text) => text.startsWith('Review modal not shown:'))
    const dialogs = await page.getByRole('dialog').filter({ visible: true }).count()
    note(testInfo, 'reviews.request()', reason ?? (dialogs > 0 ? 'a dialog showed' : 'no reason logged'))
    // If the review modal did show, close it for the next test.
    if (dialogs > 0) await page.keyboard.press('Escape')
  })

  test('#example-support-handler: registers and unregisters the handler without errors', async ({
    admin,
  }, testInfo) => {
    await openExample(admin, at('example-support-handler'))
    const registered = await (await admin.appFrame()).evaluate(
      () => typeof window.shopify.support.registerHandler === 'function',
    )
    note(testInfo, 'shopify.support.registerHandler', registered ? 'is a function' : 'is not defined')
    note(testInfo, 'not covered', 'the harness app has no Support link extension, so the callback is ignored')
    // Unmounts the example: onBeforeUnmount unregisters the handler.
    await admin.open('/modal')
  })

  test('#example-environment: on desktop, the button is not the floating one', async ({ admin }) => {
    const { app } = admin
    await openExample(admin, at('example-environment'))
    await expect(app.locator('s-button', { hasText: 'New order' })).toBeVisible()
    await expect(app.locator('.floating-action')).toHaveCount(0)
    const mobile = await (await admin.appFrame()).evaluate(() => window.shopify.environment.mobile)
    expect(mobile).toBe(false)
  })

  test('#example-scanner: on desktop, the scan button is not shown', async ({ admin }) => {
    const { app } = admin
    await openExample(admin, at('example-scanner'))
    await expect(app.getByTestId('route-path')).toHaveText(`/examples/${at('example-scanner')}`)
    // "Showing the button only on mobile and POS is this example's choice"
    await expect(app.locator('s-button', { hasText: 'Scan barcode' })).toHaveCount(0)
  })

  test('#example-sidekick: isEnabled() settles without an error', async ({ admin }, testInfo) => {
    const { app } = admin
    await openExample(admin, at('example-sidekick'))
    const enabled = await (await admin.appFrame()).evaluate(() =>
      window.shopify.sidekick.isEnabled().then(
        (value) => String(value),
        (error: unknown) => `rejected: ${String(error)}`,
      ),
    )
    note(testInfo, 'sidekick.isEnabled()', enabled)
    // "Check isEnabled() before showing the entry point"
    await expect(app.locator('s-button', { hasText: 'Ask Sidekick' })).toHaveCount(enabled === 'true' ? 1 : 0)
  })

  test('#example-app-extensions: app.extensions() settles; without the embed, the banner shows', async ({
    admin,
  }, testInfo) => {
    const { app } = admin
    await openExample(admin, at('example-app-extensions'))
    const extensions = await (await admin.appFrame()).evaluate(() =>
      window.shopify.app.extensions().then(
        (list) => JSON.stringify(list),
        (error: unknown) => `rejected: ${String(error)}`,
      ),
    )
    note(testInfo, 'app.extensions()', extensions.slice(0, 400))
    // The harness app has no theme app extension: when the call resolves, no embed is
    // found and the banner shows; when it rejects, the example shows nothing.
    await expect(app.locator('s-banner')).toHaveCount(extensions.startsWith('rejected') ? 0 : 1)
  })

  test('#example-web-vitals: registers and unregisters onReport without errors', async ({
    admin,
  }, testInfo) => {
    await openExample(admin, at('example-web-vitals'))
    const registered = await (await admin.appFrame()).evaluate(
      () => typeof window.shopify.webVitals.onReport === 'function',
    )
    note(testInfo, 'shopify.webVitals.onReport', registered ? 'is a function' : 'is not defined')
    // A report is sent with navigator.sendBeacon('/api/web-vitals'); record whether one came.
    await admin.page.waitForTimeout(5_000)
    const beacons = (await mockCalls(admin)).filter((c) => c === 'POST /api/web-vitals').length
    note(testInfo, 'web vitals reports within 5 s', String(beacons))
    await admin.open('/modal')
  })
})
