<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <h1>NavMenu</h1>
  <p>
    The NavMenu in App.vue puts one link per scenario in the admin sidebar. The footer's
    <code>load</code> id changes only when the app reloads.
  </p>
  <RouterLink to="/save-bar" data-testid="router-link-save-bar"
    >RouterLink to the save bar page</RouterLink
  >
</template>
