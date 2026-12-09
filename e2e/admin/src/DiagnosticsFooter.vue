<script setup lang="ts">
import { useRoute } from 'vue-router'
import { diagnostics } from './diagnostics'

const route = useRoute()
</script>

<template>
  <footer class="e2e-diagnostics">
    <span>route <code data-testid="route-path">{{ route.path }}</code></span>
    <span>load <code data-testid="load-id">{{ diagnostics.loadId }}</code></span>
    <span>mounts <code data-testid="app-mounts">{{ diagnostics.mounts }}</code></span>
    <span>shopify global <code data-testid="bridge-present">{{ diagnostics.bridge }}</code></span>
    <pre data-testid="app-errors">{{ diagnostics.errors.join('\n') }}</pre>
  </footer>
</template>
