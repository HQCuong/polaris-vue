import { expect, type Locator, type TestInfo } from '@playwright/test'
import type { Admin } from './fixtures'
import { adminAppUrl } from './env'

// Shared by the examples-*.spec.ts files, which run the code of the "## Examples" sections
// of docs/app-bridge/*.md (extracted to src/examples/ by scripts/extract-examples.mjs).
//
// The examples call `fetch('/api/...')`. The harness has no backend: the Vite server answers
// those from memory (mock-api.ts). So a test here observes what the example does in the
// admin around its request; it says nothing about a real backend.

/** A request the mock API received (mock-api.ts). */
export interface MockRequest {
  method: string
  path: string
  body: unknown
  /** Whether it carried an `Authorization: Bearer ...` header. */
  bearer: boolean
  status: number
}

/** What `POST /api/__e2e/state` accepts (the fields of mock-api.ts's state). */
export type MockState = Record<string, unknown>

async function call(admin: Admin, method: string, path: string, body?: unknown): Promise<unknown> {
  const frame = await admin.appFrame()
  return frame.evaluate(
    async ([verb, url, json]) => {
      const res = await fetch(url, {
        method: verb,
        headers: json === undefined ? {} : { 'Content-Type': 'application/json' },
        body: json === undefined ? undefined : JSON.stringify(json),
      })
      if (!res.ok) throw new Error(`mock API ${verb} ${url}: ${res.status}`)
      return res.status === 204 ? null : ((await res.json()) as unknown)
    },
    [method, path, body] as const,
  )
}

/** Changes the mock API's data, for example `{ failNext: 1 }` or `{ delayMs: 1500 }`. */
export async function setMock(admin: Admin, state: MockState): Promise<void> {
  await call(admin, 'POST', '/api/__e2e/state', state)
}

/** The requests the mock API received since the example was opened. */
export async function mockRequests(admin: Admin): Promise<MockRequest[]> {
  return (await call(admin, 'GET', '/api/__e2e/log')) as MockRequest[]
}

/** The mock API's requests as "METHOD path" lines, decoded. */
export async function mockCalls(admin: Admin): Promise<string[]> {
  return (await mockRequests(admin)).map((r) => `${r.method} ${decodeURIComponent(r.path)}`)
}

/**
 * Resets the mock API (then applies `state`) and opens the page of one docs example,
 * freshly mounted. `id` is "<page>/<anchor>", as in src/examples/index.ts.
 */
export async function openExample(admin: Admin, id: string, state?: MockState): Promise<void> {
  // The mock API is reached through the app, so the app must be loaded first.
  if (!admin.page.url().startsWith(adminAppUrl(admin.env))) await admin.load('/')
  await call(admin, 'POST', '/api/__e2e/reset')
  if (state) await setMock(admin, state)
  await admin.open(`examples/${id}`)
}

/**
 * A toast in the admin. The admin writes a toast's text twice: into the visible toast and
 * into a screen-reader announcer; this is the visible one.
 */
export function toast(admin: Admin, text: string): Locator {
  return admin.page.getByText(text, { exact: true }).filter({ visible: true }).first()
}

/** The admin's save bar buttons (labels as Shopify's examples give them). */
export const saveBar = (admin: Admin) => ({
  save: admin.page.getByRole('button', { name: 'Save', exact: true }),
  discard: admin.page.getByRole('button', { name: 'Discard', exact: true }),
})

/** Events an example emitted to its host (src/examples-host/hosts.ts). */
export async function exampleEvents(admin: Admin): Promise<{ name: string; payload: unknown }[]> {
  const frame = await admin.appFrame()
  return frame.evaluate(() => [...(window.e2eExampleEvents ?? [])])
}

/** Waits until no visible admin frame contains `selector` (a modal or window closed). */
export async function expectFrameGone(admin: Admin, selector: string): Promise<void> {
  await expect
    .poll(
      () =>
        admin.frameWith(selector, 1_000).then(
          () => 'open',
          () => 'closed',
        ),
      { message: `the frame with ${selector} closed`, timeout: 15_000 },
    )
    .toBe('closed')
}

/** Records something seen in the admin that the docs do not promise (run output and report). */
export function note(info: TestInfo, type: string, description: string): void {
  info.annotations.push({ type, description })
  console.log(`[seen] ${type}: ${description}`)
}

/** The `value` property of a Polaris field (s-text-field, s-number-field, s-text-area). */
export function fieldValue(field: Locator): Promise<string> {
  return field.evaluate((element) => String((element as HTMLInputElement).value))
}

/**
 * Clicks the admin's own Close button of the open modal or app window (Escape doesn't close
 * an app window, nor a modal while the focus is inside its content).
 */
export async function closeOverlay(admin: Admin): Promise<void> {
  await admin.page
    .locator('button[aria-label="Close"]:not([disabled])')
    .filter({ visible: true })
    .first()
    .click()
}

/** Whether the admin shows a `role="progressbar"` within `timeout` (its loading bar's DOM is undocumented). */
export function sawProgressbar(admin: Admin, timeout = 5_000): Promise<boolean> {
  return admin.page
    .getByRole('progressbar')
    .first()
    .waitFor({ state: 'visible', timeout })
    .then(
      () => true,
      () => false,
    )
}

/** Clicks the close button in the header of the admin's modal ("Close overlay", seen 2026-12-09). */
export async function closeModal(admin: Admin): Promise<void> {
  await admin.page.getByRole('button', { name: 'Close overlay', exact: true }).click()
}
