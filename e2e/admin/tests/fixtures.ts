import { existsSync } from 'node:fs'
import { expect, test as base, type Frame, type FrameLocator, type Page } from '@playwright/test'
import { STORAGE_STATE } from '../playwright.config'
import { adminAppUrl, requireEnv, type E2EEnv } from './env'

/**
 * Where things live in the admin:
 * - The app runs in an iframe of admin.shopify.com (`app`, a FrameLocator).
 * - App Bridge renders the title bar, save bar, toasts, the app nav and the frame of
 *   modals and app windows in the admin's own page (`page`, the top frame).
 * - Modal HTML content and `src` routes render in further iframes of the admin page;
 *   `frameWith()` finds them by a selector they contain.
 */
export class Admin {
  readonly app: FrameLocator

  constructor(
    readonly page: Page,
    readonly env: E2EEnv,
  ) {
    this.app = page.frameLocator(env.appIframeSelector)
  }

  /** Opens a route of the app inside the admin and waits until the app has mounted. */
  async open(route: string): Promise<void> {
    await this.page.goto(adminAppUrl(this.env, route))
    if (/accounts\.shopify\.com/.test(this.page.url())) {
      throw new Error('The saved admin session has expired. Run `npm run e2e:login` again.')
    }
    await expect(
      this.app.getByTestId('app-mounts'),
      'the app mounted in the admin iframe',
    ).toHaveText('1', { timeout: 60_000 })
    await expect(this.app.getByTestId('bridge-present')).toHaveText('true')
    await expect(this.app.getByTestId('route-path')).toHaveText(`/${route.replace(/^\//, '')}`)
  }

  /** The admin's frame that hosts the app (as a Frame, for comparisons). */
  async appFrame(): Promise<Frame> {
    const handle = await this.page.locator(this.env.appIframeSelector).elementHandle()
    const frame = await handle?.contentFrame()
    if (!frame) throw new Error(`No app iframe matches ${this.env.appIframeSelector}`)
    return frame
  }

  /**
   * Polls the admin page's frames, other than the main frame and the app iframe, for
   * one that contains `selector`, and returns it. Used for modal content, src modals
   * and app windows, whose iframes the admin creates.
   */
  async frameWith(selector: string, timeout = 30_000): Promise<Frame> {
    const appFrame = await this.appFrame()
    const deadline = Date.now() + timeout
    while (Date.now() < deadline) {
      for (const frame of this.page.frames()) {
        if (frame === this.page.mainFrame() || frame === appFrame) continue
        const count = await frame
          .locator(selector)
          .count()
          .catch(() => 0)
        if (count > 0) return frame
      }
      await this.page.waitForTimeout(250)
    }
    throw new Error(`No admin frame other than the app iframe contains ${selector}`)
  }
}

export const test = base.extend<{ admin: Admin }>({
  admin: async ({ page }, use) => {
    const env = requireEnv()
    if (!existsSync(STORAGE_STATE)) {
      throw new Error(
        `No saved admin session at ${STORAGE_STATE}. Run \`npm run e2e:login\` first.`,
      )
    }
    const admin = new Admin(page, env)
    await use(admin)
    // Every scenario must run without Vue errors or uncaught errors in the app.
    const errors = admin.app.getByTestId('app-errors')
    if ((await errors.count()) > 0) {
      await expect(errors, 'errors recorded by the app').toHaveText('')
    }
  },
})

export { expect }
