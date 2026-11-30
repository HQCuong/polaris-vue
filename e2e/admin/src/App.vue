<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { NavMenu } from 'polaris-vue-elements/app-bridge'
import { diagnostics } from './diagnostics'
import { scenarios } from './scenarios'

const route = useRoute()
const bare = computed(() => route.meta.bare === true)

onMounted(() => {
  diagnostics.mounts++
})
</script>

<template>
  <!-- RouterLink, like the router Link in Shopify's React Router app template: App Bridge
       follows the link the app rendered, so the app's router handles the navigation. -->
  <NavMenu v-if="!bare">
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
