import { expect, test } from './fixtures'

// TitleBar (ui-title-bar) on a page. The admin renders the title and buttons above
// the app iframe, in its own page.

test.describe('TitleBar', () => {
  test.beforeEach(async ({ admin }) => {
    await admin.open('title-bar')
  })

  test('title shows in the admin title bar', async ({ admin }) => {
    // The admin shows the title as the page heading (and again in its breadcrumb link).
    await expect(
      admin.page.getByRole('heading', { name: 'E2E Title bar', exact: true }),
    ).toBeVisible()
  })

  test('checklist: TitleBar primary and secondary buttons run @click', async ({ admin }) => {
    const { app, page } = admin
    await page.getByRole('button', { name: 'E2E Primary', exact: true }).click()
    await expect(app.getByTestId('title-bar-primary-clicks')).toHaveText('1')
    await page.getByRole('button', { name: 'E2E Secondary', exact: true }).click()
    await expect(app.getByTestId('title-bar-secondary-clicks')).toHaveText('1')
  })

  test('checklist: a reactive title change updates the admin title bar', async ({ admin }) => {
    const { app, page } = admin
    await app.getByTestId('rename-title').click()
    await expect(app.getByTestId('title-bar-title')).toHaveText('E2E Title bar renamed')
    await expect(
      page.getByRole('heading', { name: 'E2E Title bar renamed', exact: true }),
    ).toBeVisible()
  })
})
