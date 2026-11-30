<script setup lang="ts">
import { onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { SBadge, SButton } from 'polaris-vue-elements'
import { Modal, TitleBar } from 'polaris-vue-elements/app-bridge'

// v-model:open and events
const open = ref(false)
const showCount = ref(0)
const hideCount = ref(0)

// Vue state rendered inside the teleported content
const nativeClicks = ref(0)
const polarisClicks = ref(0)
const ticks = ref(0)
const note = ref('')

// TitleBar child
const title = ref('E2E Modal title')
const primaryClicks = ref(0)
const closeClicks = ref(0)

// `content` identity across show(): each distinct `content` element gets a number.
const modal = useTemplateRef<InstanceType<typeof Modal>>('modal')
const contentNumbers = new WeakMap<object, number>()
let nextContentNumber = 1
const contentIds = ref<number[]>([])
function onShow(): void {
  showCount.value++
  const content = modal.value?.$el.content
  if (!content) {
    contentIds.value.push(0)
    return
  }
  if (!contentNumbers.has(content)) contentNumbers.set(content, nextContentNumber++)
  contentIds.value.push(contentNumbers.get(content) ?? 0)
}

// A counter that keeps changing while the modal is open.
let timer: ReturnType<typeof setInterval> | undefined
watch(open, (isOpen) => {
  clearInterval(timer)
  if (isOpen) timer = setInterval(() => ticks.value++, 500)
})
onBeforeUnmount(() => clearInterval(timer))

// The src variant
const srcOpen = ref(false)
const srcShowCount = ref(0)
const srcHideCount = ref(0)
const srcCloseClicks = ref(0)
</script>

<template>
  <h1>Modal</h1>
  <div class="e2e-controls">
    <button type="button" data-testid="open-modal" @click="open = true">Open modal</button>
    <button type="button" data-testid="open-src-modal" @click="srcOpen = true">
      Open src modal
    </button>
  </div>

  <dl class="e2e-state">
    <dt>open</dt>
    <dd data-testid="modal-open">{{ open }}</dd>
    <dt>show events</dt>
    <dd data-testid="modal-show-count">{{ showCount }}</dd>
    <dt>hide events</dt>
    <dd data-testid="modal-hide-count">{{ hideCount }}</dd>
    <dt>content ids per show</dt>
    <dd data-testid="modal-content-ids">{{ contentIds.join(',') }}</dd>
    <dt>native button clicks</dt>
    <dd data-testid="modal-native-clicks">{{ nativeClicks }}</dd>
    <dt>SButton clicks</dt>
    <dd data-testid="modal-polaris-clicks">{{ polarisClicks }}</dd>
    <dt>ticks</dt>
    <dd data-testid="modal-ticks">{{ ticks }}</dd>
    <dt>textarea v-model</dt>
    <dd data-testid="modal-note">{{ note }}</dd>
    <dt>title</dt>
    <dd data-testid="modal-title">{{ title }}</dd>
    <dt>title bar primary clicks</dt>
    <dd data-testid="modal-primary-clicks">{{ primaryClicks }}</dd>
    <dt>title bar close clicks</dt>
    <dd data-testid="modal-close-clicks">{{ closeClicks }}</dd>
    <dt>src modal open</dt>
    <dd data-testid="src-modal-open">{{ srcOpen }}</dd>
    <dt>src modal show events</dt>
    <dd data-testid="src-modal-show-count">{{ srcShowCount }}</dd>
    <dt>src modal hide events</dt>
    <dd data-testid="src-modal-hide-count">{{ srcHideCount }}</dd>
    <dt>src modal close clicks</dt>
    <dd data-testid="src-modal-close-clicks">{{ srcCloseClicks }}</dd>
  </dl>

  <Modal ref="modal" id="e2e-modal" v-model:open="open" @show="onShow" @hide="hideCount++">
    <!-- One parent element, as Shopify requires for HTML modal content. -->
    <div class="e2e-modal-body" data-testid="modal-body">
      <p>Ticks: <span data-testid="modal-ticks-inside">{{ ticks }}</span></p>
      <p>Native clicks: <span data-testid="modal-native-clicks-inside">{{ nativeClicks }}</span></p>
      <p>
        SButton clicks: <span data-testid="modal-polaris-clicks-inside">{{ polarisClicks }}</span>
      </p>
      <button type="button" data-testid="modal-native-button" @click="nativeClicks++">
        Native button
      </button>
      <SButton data-testid="modal-s-button" @click="polarisClicks++">Polaris button</SButton>
      <SBadge data-testid="modal-s-badge" tone="success">Polaris badge</SBadge>
      <s-text data-testid="modal-raw-s-text">Raw s-text</s-text>
      <label>
        Note
        <textarea v-model="note" data-testid="modal-textarea" rows="3" />
      </label>
      <button type="button" data-testid="modal-rename-title" @click="title = 'E2E Modal renamed'">
        Rename title
      </button>
    </div>
    <TitleBar :title="title">
      <button variant="primary" @click="primaryClicks++">E2E Modal primary</button>
      <button
        @click="
          closeClicks++;
          open = false
        "
      >
        E2E Modal close
      </button>
    </TitleBar>
  </Modal>

  <Modal
    id="e2e-src-modal"
    src="/modal-src-content"
    v-model:open="srcOpen"
    @show="srcShowCount++"
    @hide="srcHideCount++"
  >
    <TitleBar title="E2E src modal">
      <button
        @click="
          srcCloseClicks++;
          srcOpen = false
        "
      >
        E2E src modal close
      </button>
    </TitleBar>
  </Modal>
</template>
