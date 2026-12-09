import { expect, test } from './fixtures'
import { mockRequests, note, openExample, toast } from './examples'

// The examples of docs/app-bridge/title-bar.md, run as the docs show them
// (src/examples/title-bar/). `/api/*` is answered by the harness's mock API (mock-api.ts).

test.describe('docs examples: title-bar.md', () => {
  test.describe('#example-title-bar-in-modal', () => {
    const ID = 'title-bar/example-title-bar-in-modal'
    const BODY = 'p:has-text("The products become visible on your online store.")'
    const TITLE = 'Publish 2 products?'

    test('TitleBar sets the modal header and footer, and Publish runs in the page', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, ID)
      await app.locator('s-button', { hasText: 'Publish' }).click()
      // "The title is computed from the selection before the modal opens."
      await expect(page.getByText(TITLE, { exact: true })).toBeVisible()
      await admin.frameWith(BODY)
      await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible()

      // "The buttons' click handlers run in your page, so publish can show the toast."
      await page.getByRole('button', { name: 'Publish', exact: true }).click()
      await expect(toast(admin, 'Products published')).toBeVisible()
      await expect(page.getByText(TITLE, { exact: true })).toBeHidden()
      const post = (await mockRequests(admin)).find((request) => request.method === 'POST')
      expect(post?.body).toEqual({ ids: ['gid://shopify/Product/1', 'gid://shopify/Product/2'] })
    })

    test('Cancel closes the modal; a failed request shows the error toast and keeps it open', async ({
      admin,
    }) => {
      const { app, page } = admin
      await openExample(admin, ID, { failNext: 1 })
      await app.locator('s-button', { hasText: 'Publish' }).click()
      await page.getByRole('button', { name: 'Publish', exact: true }).click()
      await expect(toast(admin, 'Could not publish the products')).toBeVisible()
      await expect(page.getByText(TITLE, { exact: true })).toBeVisible()
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await expect(page.getByText(TITLE, { exact: true })).toBeHidden()
    })
  })

  test.describe('#example-page-title-bar', () => {
    const ID = 'title-bar/example-page-title-bar'

    test('s-page puts the heading and the primary action in the admin title bar', async ({
      admin,
    }, testInfo) => {
      const { page } = admin
      await openExample(admin, ID)
      // "heading follows the loaded record, so the title bar names the product."
      await expect(page.getByRole('heading', { name: 'Wool sweater' }).first()).toBeVisible()
      // Shopify's title bar page documents the primary-action slot of s-page.
      await page.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(toast(admin, 'Product saved')).toBeVisible()

      // Where the admin draws the other slots is not asserted; record what it shows.
      for (const [slot, locator] of [
        ['breadcrumb-actions "Products"', page.getByRole('link', { name: 'Products', exact: true })],
        ['secondary-actions "More actions"', page.getByRole('button', { name: 'More actions' })],
        ['accessory "Draft"', page.getByText('Draft', { exact: true })],
      ] as const) {
        const visible = (await locator.filter({ visible: true }).count()) > 0
        note(testInfo, slot, visible ? 'visible in the admin page' : 'not found in the admin page')
      }
    })

    test('without a loaded record, the heading is the fallback', async ({ admin }) => {
      // The mock API has no products: the request fails and `product` stays null.
      await openExample(admin, ID, { products: [] })
      await expect(admin.page.getByRole('heading', { name: 'Product', exact: true }).first()).toBeVisible()
    })
  })
})
