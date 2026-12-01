/** Query parameter: 's-app-nav' makes App.vue render <s-app-nav> instead of NavMenu. */
export const APP_NAV_PARAM = 'e2e-nav'

/** One entry per scenario page; App.vue's NavMenu and HomePage.vue list them. */
export const scenarios = [
  { path: '/modal', label: 'E2E Modal' },
  { path: '/save-bar', label: 'E2E Save bar' },
  { path: '/title-bar', label: 'E2E Title bar' },
  { path: '/nav-menu', label: 'E2E Nav menu' },
  { path: '/app-window', label: 'E2E App window' },
  { path: '/app-bridge', label: 'E2E useAppBridge' },
  { path: '/css', label: 'E2E CSS' },
] as const
