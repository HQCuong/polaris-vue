import { expect, test } from './fixtures'

// Modal (ui-modal). Content is teleported into `modal.content`, which App Bridge moves
// into a modal iframe of the admin page; the TitleBar child becomes the modal's header
// and footer in the admin page itself.

const BODY = '[data-testid="modal-body"]'

test.describe('Modal', () => {
  test.beforeEach(async ({ admin }) => {
    await admin.open('modal')
  })

  test('v-model:open opens the modal and @show fires', async ({ admin }) => {
    const { app } = admin
    await app.getByTestId('open-modal').click()
    await expect(app.getByTestId('modal-show-count')).toHaveText('1')
    await expect(app.getByTestId('modal-open')).toHaveText('true')
    await admin.frameWith(BODY)
  })

  test('checklist: Vue @click and s-* elements work inside teleported Modal content', async ({
    admin,
  }) => {
    const { app } = admin
    await app.getByTestId('open-modal').click()
    const modal = await admin.frameWith(BODY)

    await modal.getByTestId('modal-native-button').click()
    await expect(app.getByTestId('modal-native-clicks')).toHaveText('1')
    await expect(modal.getByTestId('modal-native-clicks-inside')).toHaveText('1')

    await modal.getByTestId('modal-s-button').click()
    await expect(app.getByTestId('modal-polaris-clicks')).toHaveText('1')
    await expect(modal.getByTestId('modal-polaris-clicks-inside')).toHaveText('1')

    // Upgraded Polaris elements have a shadow root; an unknown tag would not.
    for (const id of ['modal-s-button', 'modal-s-badge', 'modal-raw-s-text']) {
      const upgraded = await modal.getByTestId(id).evaluate((el) => el.shadowRoot !== null)
      expect(upgraded, `${id} is an upgraded Polaris element in the modal`).toBe(true)
    }
  })

  test('a reactive counter inside the modal updates while it is open', async ({ admin }) => {
    await admin.app.getByTestId('open-modal').click()
    const modal = await admin.frameWith(BODY)
    const ticks = modal.getByTestId('modal-ticks-inside')
    const first = Number(await ticks.textContent())
    await expect.poll(async () => Number(await ticks.textContent())).toBeGreaterThan(first + 1)
  })

  test('v-model on a textarea inside the modal sees typing', async ({ admin }) => {
    await admin.app.getByTestId('open-modal').click()
    const modal = await admin.frameWith(BODY)
    await modal.getByTestId('modal-textarea').fill('typed in the admin')
    await expect(admin.app.getByTestId('modal-note')).toHaveText('typed in the admin')
  })

  test('checklist: TitleBar child sets the modal heading and its buttons run @click', async ({
    admin,
  }) => {
    const { app, page } = admin
    await app.getByTestId('open-modal').click()
    await expect(page.getByText('E2E Modal title', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'E2E Modal primary', exact: true }).click()
    await expect(app.getByTestId('modal-primary-clicks')).toHaveText('1')

    // The second button closes the modal through v-model.
    await page.getByRole('button', { name: 'E2E Modal close', exact: true }).click()
    await expect(app.getByTestId('modal-close-clicks')).toHaveText('1')
    await expect(app.getByTestId('modal-open')).toHaveText('false')
    await expect(app.getByTestId('modal-hide-count')).toHaveText('1')
    await expect(page.getByText('E2E Modal title', { exact: true })).toBeHidden()
  })

  test('checklist: a TitleBar title changed while the modal is open updates the heading', async ({
    admin,
  }) => {
    const { app, page } = admin
    await app.getByTestId('open-modal').click()
    const modal = await admin.frameWith(BODY)
    await modal.getByTestId('modal-rename-title').click()
    await expect(app.getByTestId('modal-title')).toHaveText('E2E Modal renamed')
    await expect(page.getByText('E2E Modal renamed', { exact: true })).toBeVisible()
  })

  test('closing the modal from the admin (Escape) updates v-model:open and fires @hide', async ({
    admin,
  }) => {
    const { app, page } = admin
    await app.getByTestId('open-modal').click()
    await admin.frameWith(BODY)
    // The key press can land before the admin has moved focus into the modal (it failed
    // that way in full-suite runs on 2026-12-09), so press again until the modal closes.
    await expect(async () => {
      await page.keyboard.press('Escape')
      await expect(app.getByTestId('modal-open')).toHaveText('false', { timeout: 2_000 })
    }).toPass({ timeout: 20_000 })
    await expect(app.getByTestId('modal-hide-count')).toHaveText('1')
  })

  test('checklist: modal.content identity across show(), content stays reactive after reopening twice', async ({
    admin,
  }) => {
    const { app, page } = admin
    for (let round = 1; round <= 3; round++) {
      await app.getByTestId('open-modal').click()
      await expect(app.getByTestId('modal-show-count')).toHaveText(String(round))
      const modal = await admin.frameWith(BODY)
      await modal.getByTestId('modal-native-button').click()
      await expect(app.getByTestId('modal-native-clicks')).toHaveText(String(round))
      await expect(modal.getByTestId('modal-native-clicks-inside')).toHaveText(String(round))
      await page.getByRole('button', { name: 'E2E Modal close', exact: true }).click()
      await expect(app.getByTestId('modal-open')).toHaveText('false')
    }
    // The same `content` element on every show().
    await expect(app.getByTestId('modal-content-ids')).toHaveText('1,1,1')
  })

  test('src modal loads an app route and closes from its TitleBar button', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('open-src-modal').click()
    await expect(app.getByTestId('src-modal-show-count')).toHaveText('1')
    await admin.frameWith('[data-testid="src-modal-page"]')
    await expect(page.getByText('E2E src modal', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'E2E src modal close', exact: true }).click()
    await expect(app.getByTestId('src-modal-close-clicks')).toHaveText('1')
    await expect(app.getByTestId('src-modal-open')).toHaveText('false')
    await expect(app.getByTestId('src-modal-hide-count')).toHaveText('1')
  })
})
