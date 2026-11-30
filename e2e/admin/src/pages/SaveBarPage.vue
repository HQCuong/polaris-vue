<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { SaveBar } from 'polaris-vue-elements/app-bridge'

const open = ref(false)
const showCount = ref(0)
const hideCount = ref(0)
const saveClicks = ref(0)
const discardClicks = ref(0)
const discardConfirmation = ref(false)

// What the element itself reports, read on demand.
const saveBar = useTemplateRef<InstanceType<typeof SaveBar>>('saveBar')
const elementDiscardConfirmation = ref('')
const elementShowing = ref('')
function readElement(): void {
  const el = saveBar.value?.$el
  elementDiscardConfirmation.value = String(el?.discardConfirmation)
  elementShowing.value = String(el?.showing)
}

function onSave(): void {
  saveClicks.value++
  open.value = false
}
function onDiscard(): void {
  discardClicks.value++
  open.value = false
}
</script>

<template>
  <h1>SaveBar</h1>
  <div class="e2e-controls">
    <button type="button" data-testid="show-save-bar" @click="open = true">Show save bar</button>
    <button type="button" data-testid="hide-save-bar" @click="open = false">Hide save bar</button>
    <label>
      <input
        v-model="discardConfirmation"
        type="checkbox"
        data-testid="toggle-discard-confirmation"
      />
      discardConfirmation
    </label>
    <button type="button" data-testid="read-save-bar" @click="readElement">Read element</button>
  </div>

  <dl class="e2e-state">
    <dt>open</dt>
    <dd data-testid="save-bar-open">{{ open }}</dd>
    <dt>show events</dt>
    <dd data-testid="save-bar-show-count">{{ showCount }}</dd>
    <dt>hide events</dt>
    <dd data-testid="save-bar-hide-count">{{ hideCount }}</dd>
    <dt>Save clicks</dt>
    <dd data-testid="save-bar-save-clicks">{{ saveClicks }}</dd>
    <dt>Discard clicks</dt>
    <dd data-testid="save-bar-discard-clicks">{{ discardClicks }}</dd>
    <dt>element.discardConfirmation</dt>
    <dd data-testid="save-bar-element-discard-confirmation">{{ elementDiscardConfirmation }}</dd>
    <dt>element.showing</dt>
    <dd data-testid="save-bar-element-showing">{{ elementShowing }}</dd>
  </dl>

  <SaveBar
    ref="saveBar"
    id="e2e-save-bar"
    v-model:open="open"
    :discardConfirmation="discardConfirmation"
    @show="showCount++"
    @hide="hideCount++"
  >
    <button variant="primary" @click="onSave">Save</button>
    <button @click="onDiscard">Discard</button>
  </SaveBar>
</template>
