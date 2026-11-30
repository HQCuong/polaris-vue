import { createApp } from 'vue'
import 'polaris-vue-elements/tokens.css'
import './style.css'
import App from './App.vue'
import { diagnostics, recordError } from './diagnostics'
import { router } from './router'

const app = createApp(App)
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
