<script setup lang="ts">
import { ref } from 'vue'
import { Modal, TitleBar } from 'polaris-vue-elements/app-bridge'

const open = ref(false)
</script>

<template>
  <h1>CSS</h1>
  <p>The same three probes render in the page (control) and inside the modal.</p>
  <div class="e2e-controls">
    <button type="button" data-testid="open-css-modal" @click="open = true">Open modal</button>
  </div>

  <div data-testid="css-page-probes">
    <p class="e2e-styled-global" data-testid="probe-global">Global stylesheet (style.css)</p>
    <p class="probe-scoped" data-testid="probe-scoped">SFC &lt;style scoped&gt;</p>
    <p class="probe-tokens" data-testid="probe-tokens">polaris-vue-elements/tokens.css variable</p>
  </div>

  <Modal id="e2e-css-modal" v-model:open="open">
    <div data-testid="css-modal-probes">
      <p class="e2e-styled-global" data-testid="probe-global">Global stylesheet (style.css)</p>
      <p class="probe-scoped" data-testid="probe-scoped">SFC &lt;style scoped&gt;</p>
      <p class="probe-tokens" data-testid="probe-tokens">
        polaris-vue-elements/tokens.css variable
      </p>
    </div>
    <TitleBar title="E2E CSS modal">
      <button @click="open = false">E2E CSS close</button>
    </TitleBar>
  </Modal>
</template>

<style scoped>
.probe-scoped {
  background-color: rgb(1, 128, 2);
  color: rgb(255, 255, 255);
}

.probe-tokens {
  /* --p-space-400 is 1rem in tokens/tokens.css. */
  padding-left: var(--p-space-400);
  outline: 3px solid rgb(90, 0, 160);
}
</style>
