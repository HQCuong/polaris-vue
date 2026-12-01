import { existsSync } from 'node:fs'
import {
  expect,
  test as base,
  type Browser,
  type Frame,
  type FrameLocator,
  type Page,
} from '@playwright/test'
import {
  ACTION_TIMEOUT,
  NAVIGATION_TIMEOUT,
  STORAGE_STATE,
  VIEWPORT,
  attachToChrome,
  browserMode,
} from './browser'
import { adminAppUrl, requireEnv, type E2EEnv } from './env'

/** How long the admin may take to close the overlays a previous test left open. */
const OVERLAY_CLOSE_TIMEOUT = 15_000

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
  /** How many app errors were recorded before this test's scenario started. */
  private errorBaseline = 0

  constructor(
    readonly page: Page,
    readonly env: E2EEnv,
  ) {
    this.app = page.frameLocator(env.appIframeSelector)
  }

  /**
   * Shows a route of the app inside the admin, freshly mounted.
   *
   * The first test of a run loads the admin page. Later tests reuse it: the app's own
   * router moves to `/`, which unmounts the previous scenario's page, then to the route, so
   * its page component mounts anew. That is the navigation a NavMenu or RouterLink click
   * does, and it leaves the admin loaded. Before moving on, it checks that unmounting the
   * previous page closed every overlay it had open and recorded no error, and fails with a
   * message naming that cause otherwise, rather than letting this test fail on leftovers.
   */
  async open(route: string): Promise<void> {
    const path = `/${route.replace(/^\//, '')}`
    if (path === '/' || !this.page.url().startsWith(adminAppUrl(this.env))) {
      await this.load(route)
      return
    }
    const before = await this.errors()
    await this.push('/')
    await this.expectNoOverlay()
    const unmountErrors = (await this.errors()).slice(before.length)
    if (unmountErrors.length > 0) {
      throw new Error(
        'Unmounting the previous scenario recorded app errors:\n' + unmountErrors.join('\n'),
      )
    }
    await this.push(path)
    await this.afterNavigation(path)
  }

  /**
   * Loads the admin page of `route` afresh, which reloads the app. `open()` does this for
   * the first test; tests that change what the app renders at startup call it themselves.
   */
  async load(route: string, query = ''): Promise<void> {
    await this.page.goto(adminAppUrl(this.env, route) + (query ? `?${query}` : ''))
    if (/accounts\.shopify\.com/.test(this.page.url())) {
      throw new Error(
        mode.kind === 'attach'
          ? 'Chrome is not logged in to the Shopify admin. Log in to the dev store there and ' +
              'run the suite again.'
          : 'The saved admin session has expired. Run `npm run e2e:login` again.',
      )
    }
    await this.afterNavigation(`/${route.replace(/^\//, '')}`)
  }

  private async afterNavigation(path: string): Promise<void> {
    await expect(
      this.app.getByTestId('app-mounts'),
      'the app mounted in the admin iframe',
    ).toHaveText('1', { timeout: 60_000 })
    await expect(this.app.getByTestId('bridge-present')).toHaveText('true')
    await expect(this.app.getByTestId('route-path')).toHaveText(path)
    // The admin animates the app iframe back in after an overlay closes.
    await this.waitUntilStill(await this.appFrame(), Date.now() + 10_000)
    this.errorBaseline = (await this.errors()).length
  }

  /** The errors this test's scenario recorded in the app (none before `open()`). */
  async newErrors(): Promise<string[]> {
    return (await this.errors()).slice(this.errorBaseline)
  }

  /** The admin's frame that hosts the app (as a Frame, for comparisons). */
  async appFrame(): Promise<Frame> {
    const handle = await this.page.locator(this.env.appIframeSelector).elementHandle()
    const frame = await handle?.contentFrame()
    if (!frame) throw new Error(`No app iframe matches ${this.env.appIframeSelector}`)
    return frame
  }

  /**
   * Polls the admin page's visible frames, other than the main frame and the app iframe, for
   * one that contains `selector`, and returns it. Used for modal content, src modals and app
   * windows, whose iframes the admin creates. Hidden frames are skipped.
   */
  async frameWith(selector: string, timeout = 30_000): Promise<Frame> {
    const deadline = Date.now() + timeout
    while (Date.now() < deadline) {
      for (const frame of await this.overlayFrames()) {
        const count = await frame
          .locator(selector)
          .count()
          .catch(() => 0)
        if (count > 0) {
          await this.waitUntilStill(frame, deadline)
          return frame
        }
      }
      await this.page.waitForTimeout(250)
    }
    throw new Error(`No visible admin frame other than the app iframe contains ${selector}`)
  }

  /**
   * Waits until the frame's iframe stops moving: the admin animates modals and windows in.
   * Playwright checks that an element is still inside its own frame only, so a click during
   * the animation lands where the element was, not where it is.
   */
  private async waitUntilStill(frame: Frame, deadline: number): Promise<void> {
    const element = await frame.frameElement()
    let last = JSON.stringify(await element.boundingBox())
    let stillFor = 0
    while (stillFor < 3 && Date.now() < deadline) {
      await this.page.waitForTimeout(100)
      const box = JSON.stringify(await element.boundingBox())
      stillFor = box === last ? stillFor + 1 : 0
      last = box
    }
  }

  /** Visible frames of the admin page other than the main frame and the app iframe. */
  private async overlayFrames(): Promise<Frame[]> {
    const appFrame = await this.appFrame()
    const frames: Frame[] = []
    for (const frame of this.page.frames()) {
      if (frame === this.page.mainFrame() || frame === appFrame) continue
      const visible = await frame
        .frameElement()
        .then((element) => element.isVisible())
        .catch(() => false)
      if (visible) frames.push(frame)
    }
    return frames
  }

  /**
   * Waits until the admin shows no overlay: no dialog, no save bar, and no modal or app
   * window frame. How the admin draws these is not documented; see "Assumptions to confirm"
   * in README.md.
   */
  private async expectNoOverlay(): Promise<void> {
    const leftovers = async () => {
      const found: string[] = []
      if ((await this.page.getByRole('dialog').filter({ visible: true }).count()) > 0) {
        found.push('a dialog')
      }
      const saveBar = this.page.getByRole('button', { name: /^(Save|Discard)$/ })
      if ((await saveBar.filter({ visible: true }).count()) > 0) found.push('the save bar')
      if ((await this.overlayFrames()).length > 0) found.push('a modal or app window frame')
      return found
    }
    await expect
      .poll(leftovers, {
        message: 'the previous scenario left an overlay open after its page unmounted',
        timeout: OVERLAY_CLOSE_TIMEOUT,
      })
      .toEqual([])
  }

  private async push(path: string): Promise<void> {
    const frame = await this.appFrame()
    await frame.evaluate(async (target) => {
      const router = window.e2eRouter
      if (!router) throw new Error('The app does not expose its router (src/main.ts).')
      await router.push(target)
    }, path)
  }

  private async errors(): Promise<string[]> {
    const frame = await this.appFrame()
    return frame.evaluate(() => [...(window.e2eDiagnostics?.errors ?? [])])
  }
}

/**
 * Opens a new window in your Chrome (not a tab among yours) and returns its page, matched
 * by target id so that a tab you open at the same moment is never taken instead.
 */
async function openWindow(browser: Browser): Promise<Page> {
  const context = browser.contexts()[0]
  if (!context) throw new Error('Chrome has no default browser context.')
  const existing = new Set(context.pages())
  const browserSession = await browser.newBrowserCDPSession()
  const { targetId } = await browserSession.send('Target.createTarget', {
    url: 'about:blank',
    newWindow: true,
    width: VIEWPORT.width,
    height: VIEWPORT.height,
  })
  await browserSession.detach()

  const deadline = Date.now() + 10_000
  const checked = new Set<Page>()
  while (Date.now() < deadline) {
    for (const page of context.pages()) {
      if (existing.has(page) || checked.has(page)) continue
      checked.add(page)
      const session = await context.newCDPSession(page)
      const { targetInfo } = await session.send('Target.getTargetInfo')
      if (targetInfo.targetId === targetId) {
        // With noDefaults (tests/browser.ts) Playwright leaves focus emulation off; turn it on
        // for this tab only, so the admin behaves as if it had focus.
        await session.send('Emulation.setFocusEmulationEnabled', { enabled: true })
        await session.detach()
        // Chrome stops painting a window that other windows cover, and Playwright then never
        // sees an element as stable enough to click. Raise the window once, when it opens.
        await page.bringToFront()
        return page
      }
      await session.detach()
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('Chrome did not report the window the suite opened.')
}

const mode = browserMode()

/** A trace or screenshot setting, as a string or `{ mode }`. */
function modeOf(option: unknown): string {
  if (typeof option === 'string') return option
  if (option && typeof option === 'object' && 'mode' in option) return String(option.mode)
  return 'off'
}

export const test = base.extend<{ admin: Admin }, { tab: Page }>({
  // One browser window with one tab per worker (the suite runs one worker), shared by the
  // tests. Playwright starts a new worker after a failed test, which opens a new window and
  // loads the admin again. By default Playwright launches the browser with the session saved
  // by `npm run e2e:login`; with E2E_CHROME it attaches to your Chrome, opens a new window
  // there and closes only that window at the end (tests/browser.ts).
  tab: [
    async ({ playwright, channel, headless, launchOptions, trace, screenshot }, use) => {
      if (mode.kind === 'attach') {
        // Traces and screenshots record every tab of the browser context, which here is
        // yours. The config turns them off; refuse to run if something turned them on again
        // (--trace, UI mode or an editor integration).
        const on = [
          modeOf(trace) !== 'off' && 'traces',
          modeOf(screenshot) !== 'off' && 'screenshots',
        ]
        if (on.some(Boolean)) {
          throw new Error(
            `${on.filter(Boolean).join(' and ')} are on, and with E2E_CHROME they would ` +
              'capture your own tabs. Run without --trace or UI mode.',
          )
        }
        const browser = await attachToChrome(mode.target)
        const page = await openWindow(browser)
        page.setDefaultTimeout(ACTION_TIMEOUT)
        page.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT)
        await use(page)
        await page.close()
        return
      }
      if (!existsSync(STORAGE_STATE)) {
        throw new Error(
          `No saved admin session at ${STORAGE_STATE}. Run \`npm run e2e:login\` first, or set ` +
            'E2E_CHROME=attach to use your own logged-in Chrome (see README.md).',
        )
      }
      const browser = await playwright.chromium.launch({ ...launchOptions, channel, headless })
      const context = await browser.newContext({ storageState: STORAGE_STATE, viewport: VIEWPORT })
      context.setDefaultTimeout(ACTION_TIMEOUT)
      context.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT)
      await use(await context.newPage())
      await browser.close()
    },
    { scope: 'worker' },
  ],
  // Never launch a browser per test: every test uses the shared tab.
  page: async ({ tab }, use) => {
    await use(tab)
  },
  admin: async ({ tab }, use, testInfo) => {
    const admin = new Admin(tab, requireEnv())
    await use(admin)
    if (testInfo.status !== testInfo.expectedStatus) {
      // Tells "Chrome stopped painting this window" apart from a real failure.
      const paint = await tab
        .evaluate(
          () =>
            new Promise<string>((resolve) => {
              const state = document.visibilityState
              const timer = setTimeout(() => resolve(`${state}, no animation frame in 1 s`), 1000)
              requestAnimationFrame(() => {
                clearTimeout(timer)
                resolve(`${state}, painting`)
              })
            }),
        )
        .catch((error: unknown) => `unknown (${String(error)})`)
      console.log(`[paint] ${testInfo.title}: ${paint}`)
    }
    // No scenario may record a Vue error or an uncaught error in the app.
    expect(await admin.newErrors(), 'errors recorded by the app').toEqual([])
  },
})

export { expect }
