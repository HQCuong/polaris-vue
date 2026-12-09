<script setup lang="ts">
// Hosts docs/app-bridge/modal.md#example-modal-by-id as its text describes: the modal is
// mounted once, and the button that opens it lives in another component, here used twice.
import RatesTable from '../examples/modal/example-modal-by-id/RatesTable.vue'
import ShippingHelpModal from '../examples/modal/example-modal-by-id/ShippingHelpModal.vue'
</script>

<template>
  <ShippingHelpModal />
  <div data-testid="rates-1"><RatesTable /></div>
  <div data-testid="rates-2"><RatesTable /></div>
</template>
