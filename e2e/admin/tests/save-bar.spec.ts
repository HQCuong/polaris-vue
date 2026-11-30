import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

// SaveBar (ui-save-bar). The admin renders the bar and its buttons in its own page.
// Labels: Shopify's examples give the primary button "Save" and the other "Discard".

test.describe('SaveBar', () => {
  test.beforeEach(async ({ admin }) => {
    await admin.open('save-bar')
  })

  const saveButton = (page: Page) => page.getByRole('button', { name: 'Save', exact: true })
  const discardButton = (page: Page) => page.getByRole('button', { name: 'Discard', exact: true })

  test('v-model:open shows the admin save bar and @show fires', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('show-save-bar').click()
    await expect(saveButton(page)).toBeVisible()
    await expect(discardButton(page)).toBeVisible()
    await expect(app.getByTestId('save-bar-show-count')).toHaveText('1')
    await app.getByTestId('read-save-bar').click()
    await expect(app.getByTestId('save-bar-element-showing')).toHaveText('true')
  })

  test('setting open to false from code hides the save bar and fires @hide', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('show-save-bar').click()
    await expect(saveButton(page)).toBeVisible()
    await app.getByTestId('hide-save-bar').click()
    await expect(saveButton(page)).toBeHidden()
    await expect(app.getByTestId('save-bar-hide-count')).toHaveText('1')
  })

  test('Save button runs its @click', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('show-save-bar').click()
    await saveButton(page).click()
    await expect(app.getByTestId('save-bar-save-clicks')).toHaveText('1')
    await expect(app.getByTestId('save-bar-open')).toHaveText('false')
    await expect(saveButton(page)).toBeHidden()
    await expect(app.getByTestId('save-bar-hide-count')).toHaveText('1')
  })

  test('Discard button runs its @click without a confirmation by default', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('show-save-bar').click()
    await discardButton(page).click()
    await expect(app.getByTestId('save-bar-discard-clicks')).toHaveText('1')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(saveButton(page)).toBeHidden()
  })

  test('checklist: discardConfirmation asks before Discard runs', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('toggle-discard-confirmation').check()
    await app.getByTestId('read-save-bar').click()
    await expect(app.getByTestId('save-bar-element-discard-confirmation')).toHaveText('true')

    await app.getByTestId('show-save-bar').click()
    await discardButton(page).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(app.getByTestId('save-bar-discard-clicks')).toHaveText('0')

    // The confirmation's own label is the admin's; match any "discard" button in it.
    await dialog.getByRole('button', { name: /discard/i }).click()
    await expect(app.getByTestId('save-bar-discard-clicks')).toHaveText('1')
    await expect(saveButton(page)).toBeHidden()
  })
})
