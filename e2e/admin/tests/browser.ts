import { existsSync, readFileSync } from 'node:fs'
import { homedir, platform } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser } from '@playwright/test'

/**
 * Which browser the suite drives, set by `E2E_CHROME`:
 *
 * - unset (default): Playwright launches its own browser and loads the admin session saved
 *   by `npm run e2e:login` from `.auth/state.json` (gitignored). Works for anyone; the login
 *   is needed once, and again when the session expires.
 * - `attach`: attach to your running Google Chrome (144+), already logged in to the admin,
 *   after you allow remote debugging at chrome://inspect/#remote-debugging. No login step, but
 *   Chrome asks you to allow each connection, and the suite runs in your own profile.
 *   Chrome writes the endpoint to `DevToolsActivePort` in its user data directory (first line:
 *   port, second line: the browser's WebSocket path).
 * - a `ws(s)://` or `http(s)://` endpoint, or the path to another `DevToolsActivePort` file
 *   (for example Chrome Beta's): attach there.
 *
 * The endpoint is resolved only when the suite attaches, so `--list` and `e2e:login` work
 * whatever `E2E_CHROME` says.
 */
export type BrowserMode = { kind: 'launch' } | { kind: 'attach'; target: string }

/** Shared by playwright.config.ts and the suite's own browser context (tests/fixtures.ts). */
export const VIEWPORT = { width: 1440, height: 900 }
export const ACTION_TIMEOUT = 20_000
export const NAVIGATION_TIMEOUT = 60_000

export const STORAGE_STATE = fileURLToPath(new URL('../.auth/state.json', import.meta.url))

function defaultPortFile(): string {
  switch (platform()) {
    case 'darwin':
      return join(homedir(), 'Library/Application Support/Google/Chrome/DevToolsActivePort')
    case 'win32':
      return join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/User Data/DevToolsActivePort')
    default:
      return join(homedir(), '.config/google-chrome/DevToolsActivePort')
  }
}

function endpointFromPortFile(file: string): string {
  if (!existsSync(file)) {
    throw new Error(
      `${file} does not exist. Allow remote debugging at chrome://inspect/#remote-debugging in ` +
        'Google Chrome, or unset E2E_CHROME to let Playwright launch its own browser.',
    )
  }
  const [port, path] = readFileSync(file, 'utf8').trim().split('\n')
  if (!port || !path) throw new Error(`Unexpected contents in ${file}`)
  return `ws://127.0.0.1:${port.trim()}${path.trim()}`
}

export function browserMode(): BrowserMode {
  const value = process.env.E2E_CHROME?.trim()
  return value ? { kind: 'attach', target: value } : { kind: 'launch' }
}

function resolveEndpoint(target: string): string {
  if (/^(wss?|https?):\/\//.test(target)) return target
  return endpointFromPortFile(target === 'attach' ? defaultPortFile() : target)
}

export async function attachToChrome(target: string): Promise<Browser> {
  const endpoint = resolveEndpoint(target)
  try {
    // noDefaults: leave your default context alone. Without it Playwright would turn on focus
    // emulation in every one of your tabs and redirect their downloads while the suite runs.
    return await chromium.connectOverCDP(endpoint, { timeout: 60_000, noDefaults: true })
  } catch (error) {
    throw new Error(
      `Could not attach to Chrome at ${endpoint}. Check that remote debugging is still allowed ` +
        'at chrome://inspect/#remote-debugging, and click Allow when Chrome asks.',
      { cause: error },
    )
  }
}
