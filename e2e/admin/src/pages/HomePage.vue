<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { scenarios } from '../scenarios'
</script>

<template>
  <h1>polaris-vue-elements admin E2E</h1>
  <p>One page per scenario. The NavMenu lists the same pages in the admin sidebar.</p>
  <ul>
    <li v-for="s in scenarios" :key="s.path">
      <RouterLink :to="s.path" :data-testid="`link-${s.path.slice(1)}`">{{ s.label }}</RouterLink>
    </li>
  </ul>
</template>
