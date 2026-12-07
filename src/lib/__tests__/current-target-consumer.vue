<script setup lang="ts">
// Type-only fixture: checked by `vue-tsc --build` (tsconfig.vitest.json, with
// `strictTemplates`), never run. It pins `currentTarget` in event listeners: typed as the
// element (`ElementEvent`), for manifest events, native listeners, raw tags and App Bridge
// components, while `target` keeps its DOM type so code that casts it still compiles.
// oxlint-disable-next-line import/no-unassigned-import
import '../generated/elements'
import { ref } from 'vue'
import { SButton, SCheckbox, SChoiceList, SDropZone, STextField } from '../index'
import { Modal } from '../app-bridge/index'
import type { ElementEvent, TextFieldElement } from '../index'

const name = ref('')
const checked = ref(false)
const values = ref<string[]>([])
const files = ref<readonly File[]>([])

function onPlainEvent(event: Event) {
  void event.type
}
function onTyped(event: ElementEvent<Event, TextFieldElement>) {
  name.value = event.currentTarget.value
}
</script>

<template>
  <!-- The controlled-input pattern the docs show -->
  <STextField :value="name" label="Name" @input="name = $event.currentTarget.value" />
  <SCheckbox :checked="checked" label="On" @change="checked = $event.currentTarget.checked" />
  <SChoiceList :values="values" label="Pick" @change="values = $event.currentTarget.values" />
  <SDropZone label="Files" @change="files = $event.currentTarget.files" />
  <!-- Native listener, manifest event with a DOM type, named handlers -->
  <STextField label="Key" @keydown="(e) => e.currentTarget.value.length + e.key.length" />
  <SButton @click="(e) => e.currentTarget.disabled || e.clientX > 0">Go</SButton>
  <STextField label="Typed" @input="onTyped" @change="onPlainEvent" />
  <!-- A Polaris prop that HTMLElement also declares takes the Polaris type: `prefix` is a
       writable string here, not the DOM's readonly namespace prefix -->
  <STextField label="Prefix" @focus="(e) => (e.currentTarget.prefix = '$')" />
  <!-- Code that casts `target`, as before, still compiles -->
  <STextField label="Cast" @input="name = ($event.target as HTMLInputElement).value" />
  <!-- Raw tag and App Bridge component -->
  <s-text-field label="Raw" @input="name = $event.currentTarget.value" />
  <Modal id="m" @show="(e) => e.currentTarget.hide()" />

  <!-- @vue-expect-error `target` is not the element: it may be an element inside -->
  <STextField label="Target" @input="name = $event.target.value" />
  <!-- @vue-expect-error a text field has no `checked` -->
  <STextField label="Wrong" @input="checked = $event.currentTarget.checked" />
  <!-- @vue-expect-error `files` is readonly -->
  <SDropZone label="Files" @change="$event.currentTarget.files = []" />
  <!-- @vue-expect-error each tag has its own element type: a button has no `prefix` -->
  <SButton @click="(e) => (e.currentTarget.prefix = '$')">Go</SButton>
</template>
