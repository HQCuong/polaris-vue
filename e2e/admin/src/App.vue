<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { NavMenu } from 'polaris-vue-elements/app-bridge'
import { diagnostics } from './diagnostics'
import { APP_NAV_PARAM, scenarios } from './scenarios'

const route = useRoute()
const bare = computed(() => route.meta.bare === true)
// tests/app-nav.spec.ts loads the app with ?e2e-nav=s-app-nav to render Shopify's
// <s-app-nav> instead of NavMenu. The app iframe can't use sessionStorage in the admin.
const appNav = new URLSearchParams(location.search).get(APP_NAV_PARAM) === 's-app-nav'

onMounted(() => {
  diagnostics.mounts++
})
</script>

<template>
  <!-- RouterLink, like the router Link in Shopify's React Router app template: App Bridge
       follows the link the app rendered, so the app's router handles the navigation. -->
  <s-app-nav v-if="!bare && appNav">
    <s-link href="/" rel="home">Home</s-link>
    <s-link v-for="s in scenarios" :key="s.path" :href="s.path">{{ s.label }}</s-link>
  </s-app-nav>
  <NavMenu v-else-if="!bare">
    <RouterLink to="/" rel="home">Home</RouterLink>
    <RouterLink v-for="s in scenarios" :key="s.path" :to="s.path">{{ s.label }}</RouterLink>
  </NavMenu>

  <main class="e2e-main">
    <RouterView />
  </main>

  <footer class="e2e-diagnostics">
    <span>route <code data-testid="route-path">{{ route.path }}</code></span>
    <span>load <code data-testid="load-id">{{ diagnostics.loadId }}</code></span>
    <span>mounts <code data-testid="app-mounts">{{ diagnostics.mounts }}</code></span>
    <span>shopify global <code data-testid="bridge-present">{{ diagnostics.bridge }}</code></span>
    <pre data-testid="app-errors">{{ diagnostics.errors.join('\n') }}</pre>
  </footer>
</template>
