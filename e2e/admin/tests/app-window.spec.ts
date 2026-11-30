import { expect, test } from './fixtures'

// AppWindow (s-app-window): a fullscreen window that loads `src`, a route of this app,
// in an iframe the admin creates.

const CONTENT = '[data-testid="app-window-page"]'

test.describe('AppWindow', () => {
  test.beforeEach(async ({ admin }) => {
    await admin.open('app-window')
  })

  test('v-model:open opens the window, loads the src route and fires @show', async ({ admin }) => {
    const { app } = admin
    await app.getByTestId('open-app-window').click()
    await admin.frameWith(CONTENT)
    await expect(app.getByTestId('app-window-show-count')).toHaveText('1')
    await expect(app.getByTestId('app-window-open')).toHaveText('true')
  })

  test('setting open to false from code closes the window and fires @hide', async ({ admin }) => {
    const { app } = admin
    await app.getByTestId('open-app-window-autoclose').click()
    await admin.frameWith(CONTENT)
    await expect(app.getByTestId('app-window-show-count')).toHaveText('1')
    await expect(app.getByTestId('app-window-open')).toHaveText('false', { timeout: 15_000 })
    await expect(app.getByTestId('app-window-hide-count')).toHaveText('1')
  })

  test('closing the window from the admin (Escape) updates v-model:open', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('open-app-window').click()
    await admin.frameWith(CONTENT)
    await page.keyboard.press('Escape')
    await expect(app.getByTestId('app-window-open')).toHaveText('false')
    await expect(app.getByTestId('app-window-hide-count')).toHaveText('1')
  })
})
