import { expect, test } from './fixtures'
import {
  fieldValue,
  mockCalls,
  mockRequests,
  note,
  openExample,
  saveBar,
  setMock,
  toast,
} from './examples'

// The examples of docs/app-bridge/save-bar.md, run as the docs show them
// (src/examples/save-bar/). `/api/*` is answered by the harness's mock API (mock-api.ts).
// #example-save-bar-in-app-window is prose only; its form is app-window.md#example-window-editor.

const PRODUCT_1 = 'gid://shopify/Product/1'

test.describe('docs examples: save-bar.md', () => {
  test.describe('#example-settings-form', () => {
    const ID = 'save-bar/example-settings-form'

    test('the bar shows while the state differs from what was saved, and Save hides it', async ({
      admin,
    }) => {
      const { app } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      const title = app.locator('s-text-field')
      await expect.poll(() => fieldValue(title)).toBe('Mock widget')
      await expect(bar.save).toBeHidden()

      await app.getByLabel('Title').fill('New title')
      await expect(bar.save).toBeVisible()
      await expect(bar.discard).toBeVisible()

      await bar.save.click()
      await expect(toast(admin, 'Settings saved')).toBeVisible()
      // "Saving or discarding makes `dirty` false, and SaveBar hides the bar."
      await expect(bar.save).toBeHidden()
      const put = (await mockRequests(admin)).find((request) => request.method === 'PUT')
      expect(put?.body).toEqual({ title: 'New title', enabled: true })
    })

    test('discard-confirmation asks before Discard restores the saved values', async ({ admin }) => {
      const { app, page } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      const title = app.locator('s-text-field')
      await expect.poll(() => fieldValue(title)).toBe('Mock widget')
      await app.getByLabel('Title').fill('Unwanted')
      await bar.discard.click()
      // "discard-confirmation shows a confirmation dialog when the merchant clicks Discard."
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      expect(await fieldValue(title)).toBe('Unwanted')
      await dialog.getByRole('button', { name: /discard/i }).click()
      await expect.poll(() => fieldValue(title)).toBe('Mock widget')
      await expect(bar.save).toBeHidden()
    })

    test('a failed save shows the error toast and keeps the bar', async ({ admin }) => {
      const { app } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      await expect.poll(() => fieldValue(app.locator('s-text-field'))).toBe('Mock widget')
      await app.getByLabel('Title').fill('Fails')
      // Set after the page loaded its settings, so that the save is the request that fails.
      await setMock(admin, { failNext: 1 })
      await bar.save.click()
      await expect(toast(admin, 'Could not save settings')).toBeVisible()
      await expect(bar.save).toBeVisible()
      // Leave no bar behind for the next test.
      await bar.discard.click()
      await admin.page.getByRole('dialog').getByRole('button', { name: /discard/i }).click()
      await expect(bar.save).toBeHidden()
    })
  })

  test.describe('#example-use-dirty-form', () => {
    const ID = 'save-bar/example-use-dirty-form'

    test('the composable drives the bar: load, edit, save', async ({ admin }) => {
      const { app } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      const fields = app.locator('s-number-field')
      await expect.poll(() => fieldValue(fields.nth(0))).toBe('75')
      await expect(bar.save).toBeHidden()

      await app.getByLabel('Free shipping over').fill('100')
      await expect(bar.save).toBeVisible()
      await bar.save.click()
      await expect(toast(admin, 'Shipping settings saved')).toBeVisible()
      await expect(bar.save).toBeHidden()
      const put = (await mockRequests(admin)).find((request) => request.method === 'PUT')
      // "Field values are strings, as s-number-field's value is."
      expect(put?.body).toEqual({ freeShippingOver: '100', handlingDays: '3' })
    })

    test('Discard restores the saved values, without a confirmation', async ({ admin }) => {
      const { app, page } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      const fields = app.locator('s-number-field')
      await expect.poll(() => fieldValue(fields.nth(1))).toBe('3')
      await app.getByLabel('Handling days').fill('9')
      await bar.discard.click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect.poll(() => fieldValue(fields.nth(1))).toBe('3')
      await expect(bar.save).toBeHidden()
    })
  })

  test.describe('#example-leave-confirmation', () => {
    const ID = 'save-bar/example-leave-confirmation'

    // While the bar shows, the guard calls leaveConfirmation() without awaiting it and
    // cancels the navigation ("return false"); the merchant saves or discards, then
    // navigates again. The docs state what this test asserts: on the web no dialog
    // appeared and the push was cancelled; after Discard, navigating again worked.
    test('with unsaved changes, a router.push is cancelled at once (no dialog); after Discard, a second push navigates', async ({
      admin,
    }) => {
      const { app, page } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      await expect.poll(() => fieldValue(app.locator('s-text-field'))).toBe('Wool sweater')
      await app.getByLabel('Title').fill('Unsaved title')
      await expect(bar.save).toBeVisible()

      // An in-app navigation, as a RouterLink click or router.push() does. It settles
      // with a navigation failure instead of waiting: the guard returned false.
      const frame = await admin.appFrame()
      const blocked = await frame.evaluate(async () => {
        const failure = await window.e2eRouter?.push('/products')
        return failure !== undefined
      })
      expect(blocked, 'router.push() resolved with a navigation failure').toBe(true)
      await expect(app.getByTestId('route-path')).toHaveText(`/examples/${ID}`)
      await expect(bar.save).toBeVisible()
      await page.waitForTimeout(2_000)
      await expect(page.getByRole('dialog'), 'no dialog on the web').toHaveCount(0)

      await bar.discard.click()
      await expect(bar.save).toBeHidden()
      await expect.poll(() => fieldValue(app.locator('s-text-field'))).toBe('Wool sweater')
      // The guard does not navigate by itself.
      await expect(app.getByTestId('route-path')).toHaveText(`/examples/${ID}`)

      // Nothing is unsaved now, so the guard lets the merchant's next navigation pass.
      const failure = await frame.evaluate(async () =>
        String((await window.e2eRouter?.push('/products')) ?? 'navigated'),
      )
      expect(failure).toBe('navigated')
      await expect(app.getByTestId('route-path')).toHaveText('/products')
    })

    test('leaveConfirmation() resolves at once when no save bar is visible', async ({ admin }) => {
      await openExample(admin, ID)
      await expect.poll(() => fieldValue(admin.app.locator('s-text-field'))).toBe('Wool sweater')
      const frame = await admin.appFrame()
      // Shopify: it "resolves ... when no save bar is visible".
      await frame.evaluate(() => window.shopify.saveBar.leaveConfirmation())
    })

    test('Delete product hides the bar first, shows the toast and navigates', async ({ admin }) => {
      const { app } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      await expect.poll(() => fieldValue(app.locator('s-text-field'))).toBe('Wool sweater')
      await app.getByLabel('Title').fill('Unsaved title')
      await expect(bar.save).toBeVisible()

      await app.locator('s-button', { hasText: 'Delete product' }).click()
      await expect(toast(admin, 'Product deleted')).toBeVisible()
      await expect(app.getByTestId('route-path')).toHaveText('/products')
      await expect(bar.save).toBeHidden()
      expect(await mockCalls(admin)).toContain(`DELETE /api/products/${PRODUCT_1}`)
    })

    test('Save sends the title and hides the bar', async ({ admin }) => {
      const { app } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      await expect.poll(() => fieldValue(app.locator('s-text-field'))).toBe('Wool sweater')
      await app.getByLabel('Title').fill('Merino sweater')
      await bar.save.click()
      await expect(bar.save).toBeHidden()
      const put = (await mockRequests(admin)).find((request) => request.method === 'PUT')
      expect(put?.body).toEqual({ title: 'Merino sweater' })
    })
  })

  test.describe('#example-data-save-bar', () => {
    const ID = 'save-bar/example-data-save-bar'

    test('values loaded by code do not show the bar; typing does; Save fires submit and hides it', async ({
      admin,
    }) => {
      const { app } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      const name = app.locator('s-text-field')
      await expect.poll(() => fieldValue(name)).toBe('Mock store')
      // "It ignores values that your code sets, so the values loaded in onMounted don't show
      // the bar."
      await expect(bar.save).toBeHidden()

      await app.getByLabel('Store name').fill('Renamed store')
      await expect(bar.save).toBeVisible()
      // "The submit event fires when the merchant clicks Save"
      await bar.save.click()
      await expect(toast(admin, 'Profile saved')).toBeVisible()
      // "After submit, the current values become the saved values and the bar hides"
      await expect(bar.save).toBeHidden()
      const put = (await mockRequests(admin)).find((request) => request.method === 'PUT')
      expect(put?.body).toEqual({ storeName: 'Renamed store', description: 'From the mock API' })
    })

    test('Discard asks first (data-discard-confirmation), then reset restores the Vue state', async ({
      admin,
    }) => {
      const { app, page } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      const name = app.locator('s-text-field')
      await expect.poll(() => fieldValue(name)).toBe('Mock store')
      await app.getByLabel('Store name').fill('Unwanted')
      await bar.discard.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await dialog.getByRole('button', { name: /discard/i }).click()
      // "@reset copies the saved values back into the Vue state."
      await expect.poll(() => fieldValue(name)).toBe('Mock store')
      await expect(bar.save).toBeHidden()
    })
  })

  test.describe('#example-code-set-values', () => {
    const ID = 'save-bar/example-code-set-values'

    // Picking a product needs a product in the dev store; the harness creates none. This
    // test opens the resource picker and cancels it.
    test('cancelling the resource picker changes nothing', async ({ admin }, testInfo) => {
      const { app, page } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      const select = app.locator('s-button', { hasText: 'Select product' })
      await select.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog, 'the resource picker opened').toBeVisible()
      note(testInfo, 'resource picker', (await dialog.innerText()).replace(/\s+/g, ' ').slice(0, 300))
      await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(dialog).toBeHidden()
      // "The resource picker returns undefined when the merchant cancels, so ... nothing changes."
      await expect(select).toBeVisible()
      await expect(app.locator('s-clickable-chip')).toHaveCount(0)
      await expect(bar.save).toBeHidden()
    })
  })
})
