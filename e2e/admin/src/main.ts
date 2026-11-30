import { createApp } from 'vue'
import 'polaris-vue-elements/tokens.css'
import './style.css'
import App from './App.vue'
import { recordError } from './diagnostics'
import { router } from './router'

const app = createApp(App)
app.config.errorHandler = (error) => recordError(error)
app.use(router)
// Resolve the first route before mounting, so App.vue knows whether the route is a
// bare one (rendered inside a src modal or an app window) on its first render.
await router.isReady()
app.mount('#app')
