<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useAppBridge } from 'polaris-vue-elements/app-bridge'

const sameGlobal = ref('')
const shop = ref('')
const apiKey = ref('')
const locale = ref('')
const host = ref('')
const hostDecoded = ref('')
const toastCalls = ref(0)
const loading = ref('')

// App Bridge APIs from onMounted, as AGENTS.md recommends.
onMounted(() => {
  const shopify = useAppBridge()
  sameGlobal.value = String(shopify === window.shopify)
  shop.value = shopify.config.shop ?? ''
  apiKey.value = shopify.config.apiKey
  locale.value = shopify.config.locale ?? ''
  host.value = shopify.config.host ?? ''
  try {
    hostDecoded.value = host.value ? atob(host.value) : ''
  } catch {
    hostDecoded.value = '(not base64)'
  }
})

function showToast(): void {
  useAppBridge().toast.show('E2E toast message')
  toastCalls.value++
}
function showErrorToast(): void {
  useAppBridge().toast.show('E2E error toast', { isError: true })
  toastCalls.value++
}
function setLoading(on: boolean): void {
  useAppBridge().loading(on)
  loading.value = String(on)
}
</script>

<template>
  <h1>useAppBridge</h1>
  <div class="e2e-controls">
    <button type="button" data-testid="show-toast" @click="showToast">Show toast</button>
    <button type="button" data-testid="show-error-toast" @click="showErrorToast">
      Show error toast
    </button>
    <button type="button" data-testid="loading-on" @click="setLoading(true)">loading(true)</button>
    <button type="button" data-testid="loading-off" @click="setLoading(false)">
      loading(false)
    </button>
  </div>
  <dl class="e2e-state">
    <dt>useAppBridge() === window.shopify</dt>
    <dd data-testid="same-global">{{ sameGlobal }}</dd>
    <dt>config.shop</dt>
    <dd data-testid="config-shop">{{ shop }}</dd>
    <dt>config.apiKey</dt>
    <dd data-testid="config-api-key">{{ apiKey }}</dd>
    <dt>config.locale</dt>
    <dd data-testid="config-locale">{{ locale }}</dd>
    <dt>config.host</dt>
    <dd data-testid="config-host">{{ host }}</dd>
    <dt>config.host decoded</dt>
    <dd data-testid="config-host-decoded">{{ hostDecoded }}</dd>
    <dt>toast calls</dt>
    <dd data-testid="toast-calls">{{ toastCalls }}</dd>
    <dt>last loading()</dt>
    <dd data-testid="loading-state">{{ loading }}</dd>
  </dl>
</template>
