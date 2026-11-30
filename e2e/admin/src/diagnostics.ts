import { reactive } from 'vue'

/**
 * State every page shows in its footer, so the Playwright suite can read it from the
 * app iframe:
 * - `loadId` is new on every full page load: if it changes across a navigation, the
 *   navigation reloaded the app.
 * - `mounts` counts mounts of the root component within this page load.
 * - `errors` collects Vue errors and uncaught errors; no test may add to it (tests/fixtures.ts).
 */
export const diagnostics = reactive({
  loadId: Math.random().toString(36).slice(2, 10),
  mounts: 0,
  bridge: typeof window.shopify !== 'undefined',
  errors: [] as string[],
})

export function recordError(error: unknown): void {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  diagnostics.errors.push(message)
  console.error('[e2e]', error)
}

window.addEventListener('error', (event) => recordError(event.error ?? event.message))
window.addEventListener('unhandledrejection', (event) => recordError(event.reason))
