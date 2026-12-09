import { createApp } from 'vue'
import 'polaris-vue-elements/tokens.css'
import './style.css'
import App from './App.vue'
import { diagnostics, recordError } from './diagnostics'
import RootExample from './examples-host/RootExample.vue'
import { selectedHost } from './examples-host/hosts'
import { router as harnessRouter } from './router'

// A docs example that is a whole app replaces the harness app and its router, and one that
// configures the router runs here, when the admin URL has ?e2e-example=<id>
// (src/examples-host/hosts.ts; the admin passes the query on to the app), or is reloaded
// under /app by the admin.
const host = selectedHost(location.search, location.pathname)
const root = await host?.root?.()
const router = root?.router ?? harnessRouter
await host?.setup?.(router)

const app = root ? createApp(RootExample, { example: root.component }) : createApp(App)
app.config.errorHandler = (error) => recordError(error)
app.use(router)
// The Playwright suite moves between scenarios with the app's own router instead of
// reloading the admin, and reads the errors recorded so far (tests/fixtures.ts).
window.e2eRouter = router
window.e2eDiagnostics = diagnostics
// Resolve the first route before mounting, so App.vue knows whether the route is a
// bare one (rendered inside a src modal or an app window) on its first render.
await router.isReady()
app.mount('#app')
