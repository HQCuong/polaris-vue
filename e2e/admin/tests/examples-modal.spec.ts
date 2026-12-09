import { expect, test } from './fixtures'
import {
  closeModal,
  exampleEvents,
  expectFrameGone,
  fieldValue,
  mockCalls,
  mockRequests,
  openExample,
  setMock,
  toast,
} from './examples'

// The examples of docs/app-bridge/modal.md, run as the docs show them (src/examples/modal/).
// `/api/*` is answered by the harness's mock API (mock-api.ts), not by a backend.

const PRODUCT_1 = 'gid://shopify/Product/1'

test.describe('docs examples: modal.md', () => {
  test.describe('#example-confirm-delete', () => {
    const ID = 'modal/example-confirm-delete'

    test('the title bar names the row, Delete removes it, closes the modal and shows the toast', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      const row = app.locator('s-table-row', { hasText: 'Wool sweater' })
      await row.locator('s-button').click()
      // "The row sets `pending`, and the title bar names the product."
      await expect(page.getByText('Delete Wool sweater?', { exact: true })).toBeVisible()
      await admin.frameWith('p:has-text("This permanently deletes the product")')

      // "The title bar buttons are direct children of ui-modal, so confirmDelete runs in your
      // page. The toast is shown from there, after the request."
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      await expect(toast(admin, 'Wool sweater deleted')).toBeVisible()
      await expect(row).toHaveCount(0)
      await expect(page.getByText('Delete Wool sweater?', { exact: true })).toBeHidden()
      expect(await mockCalls(admin)).toContain(`DELETE /api/products/${PRODUCT_1}`)
    })

    test('one modal serves every row', async ({ admin }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await app.locator('s-table-row', { hasText: 'Wool sweater' }).locator('s-button').click()
      await expect(page.getByText('Delete Wool sweater?', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(page.getByText('Delete Wool sweater?', { exact: true })).toBeHidden()

      await app.locator('s-table-row', { hasText: 'Linen shirt' }).locator('s-button').click()
      await expect(page.getByText('Delete Linen shirt?', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(page.getByText('Delete Linen shirt?', { exact: true })).toBeHidden()
      await expect(app.locator('s-table-row')).toHaveCount(2)
    })

    test('a failed request shows the error toast and keeps the row', async ({ admin }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await setMock(admin, { failNext: 1 })
      await app.locator('s-table-row', { hasText: 'Wool sweater' }).locator('s-button').click()
      await page.getByRole('button', { name: 'Delete', exact: true }).click()
      await expect(toast(admin, 'Could not delete the product')).toBeVisible()
      await expect(app.locator('s-table-row')).toHaveCount(2)
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(page.getByText('Delete Wool sweater?', { exact: true })).toBeHidden()
    })
  })

  test.describe('#example-form-modal', () => {
    const ID = 'modal/example-form-modal'
    const NOTE = 'textarea[name="note"]'

    test('Save sends the typed note, closes the modal and shows the toast', async ({ admin }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await app.locator('s-button', { hasText: 'Add note' }).click()
      await expect(page.getByText('Add a note', { exact: true })).toBeVisible()
      const modal = await admin.frameWith(NOTE)
      // "v-model on the <textarea> sees the merchant's typing in the admin"
      await modal.locator(NOTE).fill('Leave at the door')
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(toast(admin, 'Note saved')).toBeVisible()
      await expect(page.getByText('Add a note', { exact: true })).toBeHidden()
      const put = (await mockRequests(admin)).find((request) => request.method === 'PUT')
      expect(put?.body).toEqual({ note: 'Leave at the door' })
    })

    test("@hide clears the note when the modal closes from the admin's close button", async ({ admin }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await app.locator('s-button', { hasText: 'Add note' }).click()
      const modal = await admin.frameWith(NOTE)
      await modal.locator(NOTE).fill('Never saved')
      // "@hide clears the note however the modal closes, including from the admin's close button."
      await closeModal(admin)
      await expectFrameGone(admin, NOTE)

      await app.locator('s-button', { hasText: 'Add note' }).click()
      const reopened = await admin.frameWith(NOTE)
      await expect(reopened.locator(NOTE)).toHaveValue('')
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expectFrameGone(admin, NOTE)
    })
  })

  test.describe('#example-src-modal', () => {
    const ID = 'modal/example-src-modal'
    const EDITOR = 's-text-area'

    test('the route gets the content through window.opener, and Save in the title bar saves what was typed', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await app.locator('s-button', { hasText: 'Edit description' }).click()
      await expect(page.getByText('Edit description', { exact: true })).toBeVisible()
      const editor = await admin.frameWith(EDITOR)
      // "the route says `ready` first and the page answers with the content"
      await expect.poll(() => fieldValue(editor.locator(EDITOR))).toBe('<p>Warm.</p>')

      await editor.getByLabel('Description').fill('<p>Warmer.</p>')
      // "The Save button lives in the page's title bar. It asks the route for its content,
      // and the page saves it and shows the toast."
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(toast(admin, 'Description saved')).toBeVisible()
      await expectFrameGone(admin, EDITOR)
      const put = (await mockRequests(admin)).find((request) => request.method === 'PUT')
      expect(put?.body).toEqual({ html: '<p>Warmer.</p>' })
      expect(await exampleEvents(admin)).toContainEqual({ name: 'saved', payload: '<p>Warmer.</p>' })
    })

    test('Cancel closes the modal without a request', async ({ admin }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await app.locator('s-button', { hasText: 'Edit description' }).click()
      await admin.frameWith(EDITOR)
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expectFrameGone(admin, EDITOR)
      expect(await mockCalls(admin)).toEqual([])
    })
  })

  test.describe('#example-modal-by-id', () => {
    const BODY = 'p:has-text("Rates are calculated at checkout")'

    test('show() from another component opens the modal that is mounted once', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, 'modal/example-modal-by-id')
      for (const rates of ['rates-1', 'rates-2']) {
        await app.getByTestId(rates).getByRole('button', { name: 'How rates work' }).click()
        await expect(page.getByText('How shipping rates work', { exact: true })).toBeVisible()
        const modal = await admin.frameWith(BODY)
        await expect(modal.getByText('Free shipping applies after discounts.')).toBeVisible()
        await page.keyboard.press('Escape')
        await expectFrameGone(admin, BODY)
      }
    })
  })

  test.describe('#example-show-hide-events', () => {
    const ROUTE = '[data-testid="stub-page"]'

    test('@show disables the button, and @hide reloads the count when the admin closes the modal', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, 'modal/example-show-hide-events')
      const button = app.locator('s-button', { hasText: 'Import products' })
      await expect(app.getByText('2 products')).toBeVisible()

      await button.click()
      await expect(page.getByText('Import products', { exact: true })).toBeVisible()
      // The modal loads the route in `src` (a stub page: the docs do not show that route).
      const modal = await admin.frameWith(ROUTE)
      await expect(modal.getByTestId('stub-path')).toHaveText('/modals/import-products')
      await expect(button).toHaveJSProperty('disabled', true)

      // Stands in for the import: the mock API now has three products.
      await setMock(admin, {
        products: [1, 2, 3].map((n) => ({ id: `gid://shopify/Product/${n}`, title: `P${n}` })),
      })
      // "hide fires whichever way the modal closes, including the admin's close button"
      await page.keyboard.press('Escape')
      await expect(app.getByText('3 products')).toBeVisible()
      await expect(button).toHaveJSProperty('disabled', false)
      await expectFrameGone(admin, ROUTE)
    })
  })
})
