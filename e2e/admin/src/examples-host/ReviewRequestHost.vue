<script setup lang="ts">
// Calls askForReview() of docs/app-bridge/use-app-bridge.md#example-review-request. The
// docs call it at the end of a workflow; a button stands in for that moment here.
import { ref } from 'vue'
import { askForReview } from '../examples/use-app-bridge/example-review-request/example'

const calls = ref(0)

async function run(): Promise<void> {
  await askForReview()
  calls.value++
}
</script>

<template>
  <button data-testid="ask-for-review" @click="run">askForReview()</button>
  <code data-testid="ask-for-review-calls">{{ calls }}</code>
</template>
