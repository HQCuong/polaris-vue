/// <reference types="@shopify/app-bridge-types" />
import { watch } from 'vue'
import { defineOverlay } from './define.js'
import type { SaveBarProps } from './types.js'

/**
 * A boolean prop is on for `true` and for the empty string (a bare attribute). Copied
 * from `runtime/createWrapper.ts` on purpose: sharing a module with the main entry
 * would make Rollup emit a shared chunk that `dist/index.js` imports. Exported only for
 * `app-bridge-internals.spec.ts`, which checks that the two copies agree.
 */
export function isBooleanOn(value: unknown): boolean {
  return value === '' || Boolean(value)
}

/**
 * Wrapper around the App Bridge `ui-save-bar` element. Mirrors `SaveBar` in
 * `@shopify/app-bridge-react` 4.3.0: `open` calls `show()`/`hide()`, `show`/`hide`
 * events are emitted, and `hide()` runs on unmount. Put a `<button variant="primary">`
 * (Save) and a `<button>` (Discard) in the default slot.
 *
 * @see https://shopify.dev/docs/api/app-bridge-library/react-components/savebar
 */
export const SaveBar = /*#__PURE__*/ defineOverlay<SaveBarProps, UISaveBarElement>({
  tag: 'ui-save-bar',
  props: {
    // Assigned as a DOM property: `@shopify/app-bridge-types` documents only the
    // `discardConfirmation` getter/setter, not an attribute name.
    discardConfirmation: { type: null, default: undefined },
  },
  setup({ props, elRef, slots, sync }) {
    const applyDiscardConfirmation = (): void => {
      const el = elRef.value
      if (!el || props.discardConfirmation === undefined) return
      el.discardConfirmation = isBooleanOn(props.discardConfirmation)
    }
    watch(
      () => props.discardConfirmation,
      () => {
        if (sync.isReady()) applyDiscardConfirmation()
      },
    )
    return {
      beforeFirstSync: applyDiscardConfirmation,
      children: () => slots.default?.(),
    }
  },
})
