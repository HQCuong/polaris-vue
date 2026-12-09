import { expect, test } from './fixtures'
import {
  closeOverlay,
  expectFrameGone,
  fieldValue,
  mockCalls,
  mockRequests,
  note,
  openExample,
  saveBar,
} from './examples'

// The examples of docs/app-bridge/app-window.md, run as the docs show them
// (src/examples/app-window/). `/api/*` is answered by the harness's mock API (mock-api.ts).

const PRODUCT_1 = 'gid://shopify/Product/1'

test.describe('docs examples: app-window.md', () => {
  test.describe('#example-window-editor', () => {
    const ID = 'app-window/example-window-editor'
    const FORM = 'form[data-save-bar]'

    test('Open editor loads the editor route in the window, and closing it reloads the list', async ({
      admin,
    }) => {
      const { app } = admin
      await openExample(admin, ID)
      await expect(app.getByText('Wool sweater')).toBeVisible()
      await expect(app.getByText('Linen shirt')).toBeVisible()

      await app.locator('s-button', { hasText: 'Open editor' }).first().click()
      // "the URL is loaded in an iframe when the window opens"
      const editor = await admin.frameWith(FORM)
      await expect.poll(() => fieldValue(editor.locator('s-text-field'))).toBe('Wool sweater')
      expect(await mockCalls(admin)).toContain(`GET /api/products/${PRODUCT_1}`)

      await closeOverlay(admin)
      await expectFrameGone(admin, FORM)
      // "@hide="reload" refreshes the list after every close."
      await expect
        .poll(async () => (await mockCalls(admin)).filter((c) => c === 'GET /api/products').length)
        .toBe(2)
    })

    test('editing the form in the window shows a save bar, and Save submits the form', async ({
      admin,
    }, testInfo) => {
      const { app } = admin
      const bar = saveBar(admin)
      await openExample(admin, ID)
      await app.locator('s-button', { hasText: 'Open editor' }).first().click()
      const editor = await admin.frameWith(FORM)
      await expect.poll(() => fieldValue(editor.locator('s-text-field'))).toBe('Wool sweater')

      await editor.getByLabel('Product title').fill('Merino sweater')
      // Shopify: "add data-save-bar to its forms". Where the admin draws that bar for a
      // window is not documented; the admin page is expected.
      await expect(bar.save).toBeVisible()
      await bar.save.click()
      await expect
        .poll(async () => (await mockRequests(admin)).find((r) => r.method === 'PUT')?.body)
        .toMatchObject({ title: 'Merino sweater', description: 'Warm.' })
      await expect(bar.save).toBeHidden()

      await closeOverlay(admin)
      await expectFrameGone(admin, FORM)
      await expect(app.getByText('Merino sweater')).toBeVisible()
      note(testInfo, 'save bar of a window form', 'Save and Discard showed in the admin page')
    })
  })

  test.describe('#example-window-bulk-edit', () => {
    const ID = 'app-window/example-window-bulk-edit'
    const ROUTE = '[data-testid="stub-page"]'

    test('the selection travels in the window URL, and closing clears it and reloads the list', async ({
      admin,
    }) => {
      const { app } = admin
      await openExample(admin, ID)
      const edit = app.locator('s-button')
      await expect(edit).toHaveText(/Edit 0 selected/)
      await expect(edit).toHaveJSProperty('disabled', true)

      const boxes = app.locator('s-checkbox')
      await expect(boxes).toHaveCount(2)
      await app.getByLabel('Wool sweater').check()
      await app.getByLabel('Linen shirt').check()
      await expect(edit).toHaveText(/Edit 2 selected/)

      await edit.click()
      // The window loads /bulk-edit (a stub page: the docs do not show that route).
      const route = await admin.frameWith(ROUTE)
      await expect(route.getByTestId('stub-path')).toHaveText('/bulk-edit')
      // "The selection travels in the URL, which the bulk-edit route reads."
      await expect(route.getByTestId('stub-ids')).toHaveText(
        'gid://shopify/Product/1,gid://shopify/Product/2',
      )

      await closeOverlay(admin)
      await expectFrameGone(admin, ROUTE)
      // "After the window closes, onHide clears the selection and reloads the list."
      await expect(edit).toHaveText(/Edit 0 selected/)
      await expect
        .poll(async () => (await mockCalls(admin)).filter((c) => c === 'GET /api/products').length)
        .toBe(2)
    })
  })
})
