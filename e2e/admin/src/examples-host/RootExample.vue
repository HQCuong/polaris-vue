<script setup lang="ts">
// The root component when the app is loaded as one of the docs examples that are a whole
// app (an App.vue with its own router): the example, plus the footer the suite reads.
import { onMounted, type Component } from 'vue'
import DiagnosticsFooter from '../DiagnosticsFooter.vue'
import { diagnostics } from '../diagnostics'

defineProps<{ example: Component }>()

onMounted(() => {
  diagnostics.mounts++
})
</script>

<template>
  <component :is="example" />
  <DiagnosticsFooter />
</template>
