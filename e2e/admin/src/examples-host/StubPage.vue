<script setup lang="ts">
import { useRoute } from 'vue-router'

// Stands in for a route that a docs example links to or loads (`src`, `router.push`) but
// does not show. It shows the path and the `ids` query only: the admin adds its own query
// parameters (a session token among them) to the routes it loads in modals and windows.
const route = useRoute()
</script>

<template>
  <div data-testid="stub-page">
    <p>
      Stub page at <code data-testid="stub-path">{{ route.path }}</code>, ids
      <code data-testid="stub-ids">{{ route.query.ids }}</code>
    </p>
  </div>
</template>
