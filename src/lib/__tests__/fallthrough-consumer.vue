<script setup lang="ts">
// Type-only fixture: checked by `vue-tsc --build` (tsconfig.vitest.json, which turns on
// `strictTemplates`), never run. It pins what every wrapper accepts besides its own props:
// Vue's `ref` and `key`, `class`, `style`, HTML, `aria-*` and `data-*` attributes, native
// event listeners and `slot`, while an unknown prop or a wrongly typed one still fails.
// Side-effect imports: the opt-in `GlobalComponents` augmentations for raw tags.
// oxlint-disable-next-line import/no-unassigned-import
import '../generated/elements'
// oxlint-disable-next-line import/no-unassigned-import
import '../app-bridge/elements'
import { SBox, SButton, SLink, SModal, STextField } from '../index'
import { Modal, SaveBar, TitleBar } from '../app-bridge/index'

function onKey(event: KeyboardEvent) {
  void event.key
}
function onMouse(event: MouseEvent) {
  void event.clientX
}
</script>

<template>
  <SModal ref="modal" id="modal" class="modal" :style="{ color: 'red' }" heading="Heading" />
  <div v-for="i in 2" :key="i">
    <STextField :key="i" class="field" label="Label" aria-label="Label" data-test="field" />
  </div>
  <!-- `slot` here is the custom element's slot attribute, not Vue's deprecated slot syntax -->
  <!-- eslint-disable-next-line vue/no-deprecated-slot-attribute -->
  <SButton slot="primary-action" title="Save" @keydown="onKey" @click="(e) => e.clientX">
    Save
  </SButton>
  <Modal ref="appBridgeModal" id="ab-modal" class="modal" aria-label="Modal" @keydown="onKey" />
  <TitleBar ref="titleBar" class="title" title="Title" />
  <SaveBar ref="saveBar" id="save-bar" :key="1" class="bar" />
  <s-button ref="rawButton" class="raw" :key="1" aria-label="Raw" @keydown="onKey">Raw</s-button>
  <ui-modal ref="rawModal" class="raw" id="raw-modal" />
  <SBox data-test="box" data-v2="x" data-2x="z" data-_x="w" data-é="v" :data-count="1" dataCamel="y"
    >Data attributes</SBox
  >
  <!-- @vue-expect-error a bare `data` is not a data attribute -->
  <SBox data="x">Bare data</SBox>
  <!-- A tag with no manifest events still gets typed native listeners -->
  <SBox @click="(e) => e.clientX" @keydown="onKey">Box</SBox>
  <s-box @click="(e) => e.clientX" @keydown="onKey">Raw box</s-box>

  <!-- @vue-expect-error unknown prop -->
  <SButton foo="x">Button</SButton>
  <!-- @vue-expect-error a wrapper's own prop keeps its type -->
  <SButton :disabled="{}">Button</SButton>
  <!-- @vue-expect-error a manifest event keeps its event type (MouseEvent, not KeyboardEvent) -->
  <SButton @click="onKey">Button</SButton>
  <!-- @vue-expect-error HTML attributes are typed: `role` is a string -->
  <SButton :role="1">Button</SButton>
  <!-- @vue-expect-error native listeners are typed: keydown is a KeyboardEvent -->
  <SButton @keydown="onMouse">Button</SButton>
  <!-- @vue-expect-error native listeners are typed on a tag without manifest events too -->
  <SBox @keydown="onMouse">Box</SBox>
  <!-- @vue-expect-error unknown prop on an App Bridge component -->
  <Modal bar="x" />
  <!-- @vue-expect-error unknown prop on a raw tag -->
  <s-button foo="x">Raw</s-button>
  <!-- @vue-expect-error `rel="home"` (App Bridge, for s-app-nav) is for a raw s-link only, not SLink -->
  <SLink href="/" rel="home">Home</SLink>
  <!-- @vue-expect-error nor another raw tag -->
  <s-button rel="home">Raw</s-button>
</template>
