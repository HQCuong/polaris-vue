<script setup lang="ts">
// Runtime fixture for app-bridge-behaviour.spec.ts: a `Modal` slot written with
// `v-for`, `<template v-if>` and `v-if`, which the template compiler turns into
// fragments and comment placeholders.
import { Modal, TitleBar } from '../app-bridge'

defineProps<{ items: string[]; showExtra: boolean; showSaveBar: boolean }>()
</script>

<template>
  <Modal id="fragments">
    <p v-for="item in items" :key="item" class="item">{{ item }}</p>
    <template v-if="showExtra">
      <span class="extra">Extra</span>
      <TitleBar title="From a fragment" />
    </template>
    <ui-save-bar v-if="showSaveBar" id="raw-save-bar" />
  </Modal>
</template>
