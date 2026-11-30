import { expect, test } from './fixtures'
import { adminAppUrl } from './env'

// NavMenu (ui-nav-menu) with Vue Router in history mode. The links render in the
// admin sidebar. A navigation without a reload keeps the app's `load-id`.

const LABELS = [
  'E2E Modal',
  'E2E Save bar',
  'E2E Title bar',
  'E2E Nav menu',
  'E2E App window',
  'E2E useAppBridge',
  'E2E CSS',
]

test.describe('NavMenu', () => {
  test.beforeEach(async ({ admin }) => {
    await admin.open('nav-menu')
  })

  test('NavMenu links show in the admin sidebar', async ({ admin }) => {
    for (const label of LABELS) {
      await expect(admin.page.getByRole('link', { name: label, exact: true })).toBeVisible()
    }
  })

  test('checklist: a NavMenu link navigates with Vue Router without reloading the app', async ({
    admin,
  }) => {
    const { app, page, env } = admin
    const loadId = await app.getByTestId('load-id').textContent()

    await page.getByRole('link', { name: 'E2E Save bar', exact: true }).click()
    await expect(app.getByTestId('route-path')).toHaveText('/save-bar')
    await expect(app.getByRole('heading', { name: 'SaveBar' })).toBeVisible()
    await expect(app.getByTestId('load-id'), 'same page load: no full reload').toHaveText(
      loadId ?? '',
    )
    await expect(app.getByTestId('app-mounts')).toHaveText('1')
    await expect(page).toHaveURL(new RegExp(`^${escape(adminAppUrl(env, 'save-bar'))}`))
  })

  test('a RouterLink navigation inside the app updates the admin URL', async ({ admin }) => {
    const { app, page, env } = admin
    const loadId = await app.getByTestId('load-id').textContent()
    await app.getByTestId('router-link-save-bar').click()
    await expect(app.getByTestId('route-path')).toHaveText('/save-bar')
    await expect(app.getByTestId('load-id')).toHaveText(loadId ?? '')
    await expect(page).toHaveURL(new RegExp(`^${escape(adminAppUrl(env, 'save-bar'))}`))
  })

  test('browser back after a NavMenu navigation returns to the previous route without a reload', async ({
    admin,
  }) => {
    const { app, page } = admin
    const loadId = await app.getByTestId('load-id').textContent()
    await page.getByRole('link', { name: 'E2E Title bar', exact: true }).click()
    await expect(app.getByTestId('route-path')).toHaveText('/title-bar')
    await page.evaluate(() => history.back())
    await expect(app.getByTestId('route-path')).toHaveText('/nav-menu')
    await expect(app.getByTestId('load-id')).toHaveText(loadId ?? '')
  })
})

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
