/** Configuration of the suite, from the environment (or e2e/admin/.env). */
export interface E2EEnv {
  /** The dev store's subdomain: admin.shopify.com/store/<store>. */
  store: string
  /** The app's handle: admin.shopify.com/store/<store>/apps/<handle>. */
  appHandle: string
  /** CSS selector of the admin's iframe that hosts the app. */
  appIframeSelector: string
}

const HELP = `
The admin E2E suite needs:
  E2E_STORE       the dev store's subdomain, as in admin.shopify.com/store/<E2E_STORE>
  E2E_APP_HANDLE  the app's handle from shopify.app.toml (admin.shopify.com/store/<store>/apps/<handle>)
Set them in the shell or in e2e/admin/.env (see .env.example), then run:
  npm run e2e:login   # once, to save the admin session (or set E2E_CHROME=attach)
  npm run e2e
See e2e/admin/README.md.`

/** Reads the configuration, or throws a message that says what to set. */
export function requireEnv({ needHandle = true } = {}): E2EEnv {
  const store = process.env.E2E_STORE?.trim() ?? ''
  const appHandle = process.env.E2E_APP_HANDLE?.trim() ?? ''
  const missing = [!store && 'E2E_STORE', needHandle && !appHandle && 'E2E_APP_HANDLE'].filter(
    Boolean,
  )
  if (missing.length > 0) throw new Error(`Missing ${missing.join(' and ')}.${HELP}`)
  if (/[./]/.test(store)) {
    throw new Error(
      `E2E_STORE must be the subdomain only (for example "my-dev-store"), not "${store}".${HELP}`,
    )
  }
  return {
    store,
    appHandle,
    appIframeSelector: process.env.E2E_APP_IFRAME_SELECTOR?.trim() || 'iframe[name="app-iframe"]',
  }
}

export function adminStoreUrl(env: E2EEnv): string {
  return `https://admin.shopify.com/store/${env.store}`
}

export function adminAppUrl(env: E2EEnv, route = ''): string {
  return `${adminStoreUrl(env)}/apps/${env.appHandle}/${route.replace(/^\//, '')}`
}
