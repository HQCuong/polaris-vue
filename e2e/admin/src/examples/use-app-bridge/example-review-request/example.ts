// GENERATED from docs/app-bridge/use-app-bridge.md#example-review-request by e2e/admin/scripts/extract-examples.mjs. Do not edit: change the docs, then `npm run examples`.
import { useAppBridge } from 'polaris-vue-elements/app-bridge'

// Call this after the merchant's first campaign has been sent.
export async function askForReview(): Promise<void> {
  try {
    const result = await useAppBridge().reviews.request()
    if (!result.success) console.info(`Review modal not shown: ${result.code}`)
  } catch {
    // The review request is optional; ignore failures.
  }
}
