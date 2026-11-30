<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { AppWindow } from 'polaris-vue-elements/app-bridge'

const open = ref(false)
const showCount = ref(0)
const hideCount = ref(0)

// The window covers the app, so the test can't click a close button in the app
// iframe while it is open; this closes it from code after a delay instead.
let timer: ReturnType<typeof setTimeout> | undefined
function openThenClose(): void {
  open.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (open.value = false), 4000)
}
onBeforeUnmount(() => clearTimeout(timer))

// Every event the element itself dispatches, in order, to tell a missing `hide` event apart
// from a wrapper that ignores one.
const nativeEvents = ref<string[]>([])
const appWindow = useTemplateRef<{ $el: HTMLElement }>('appWindow')
onMounted(() => {
  for (const type of ['show', 'hide', 'aftershow', 'afterhide', 'close', 'cancel']) {
    appWindow.value?.$el.addEventListener(type, () => nativeEvents.value.push(type))
  }
})
</script>

<template>
  <h1>AppWindow</h1>
  <div class="e2e-controls">
    <button type="button" data-testid="open-app-window" @click="open = true">
      Open app window
    </button>
    <button type="button" data-testid="open-app-window-autoclose" @click="openThenClose">
      Open, close from code after 4 s
    </button>
  </div>
  <dl class="e2e-state">
    <dt>open</dt>
    <dd data-testid="app-window-open">{{ open }}</dd>
    <dt>show events</dt>
    <dd data-testid="app-window-show-count">{{ showCount }}</dd>
    <dt>hide events</dt>
    <dd data-testid="app-window-hide-count">{{ hideCount }}</dd>
    <dt>native events</dt>
    <dd data-testid="app-window-native-events">{{ nativeEvents.join(',') }}</dd>
  </dl>

  <AppWindow
    ref="appWindow"
    id="e2e-app-window"
    src="/app-window-content"
    v-model:open="open"
    @show="showCount++"
    @hide="hideCount++"
  />
</template>
