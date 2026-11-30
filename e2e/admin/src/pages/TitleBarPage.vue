<script setup lang="ts">
import { ref } from 'vue'
import { TitleBar } from 'polaris-vue-elements/app-bridge'

const title = ref('E2E Title bar')
const primaryClicks = ref(0)
const secondaryClicks = ref(0)
</script>

<template>
  <TitleBar :title="title">
    <button variant="primary" @click="primaryClicks++">E2E Primary</button>
    <button @click="secondaryClicks++">E2E Secondary</button>
  </TitleBar>

  <h1>TitleBar</h1>
  <div class="e2e-controls">
    <button type="button" data-testid="rename-title" @click="title = 'E2E Title bar renamed'">
      Rename title
    </button>
  </div>
  <dl class="e2e-state">
    <dt>title</dt>
    <dd data-testid="title-bar-title">{{ title }}</dd>
    <dt>primary clicks</dt>
    <dd data-testid="title-bar-primary-clicks">{{ primaryClicks }}</dd>
    <dt>secondary clicks</dt>
    <dd data-testid="title-bar-secondary-clicks">{{ secondaryClicks }}</dd>
  </dl>
</template>
