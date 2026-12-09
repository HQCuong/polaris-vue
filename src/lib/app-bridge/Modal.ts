/// <reference types="@shopify/app-bridge-types" />
import { h, nextTick, shallowRef, Teleport } from 'vue'
import { defineOverlay } from './define.js'
import { SaveBar } from './SaveBar.js'
import { splitModalChildren } from './splitModalChildren.js'
import { TitleBar } from './TitleBar.js'
import type { ModalProps } from './types.js'

/**
 * Wrapper around the App Bridge `ui-modal` element. Mirrors `Modal` in
 * `@shopify/app-bridge-react` 4.3.0:
 *
 * - `open` calls `show()`/`hide()`, `show`/`hide` events are emitted, and `hide()`
 *   runs on unmount.
 * - A `TitleBar` (or `<ui-title-bar>`) and a `SaveBar` (or `<ui-save-bar>`) in the
 *   default slot stay as direct children of `ui-modal`.
 * - Everything else is teleported into the element's `content`, inside an empty
 *   `<div>` child. Until `ui-modal` is defined (and during SSR) the content is not
 *   rendered, as in React, where the portal is `null` until `modal.content` exists.
 *
 * @see https://shopify.dev/docs/api/app-bridge-library/react-components/modal
 */
export const Modal = /*#__PURE__*/ defineOverlay<ModalProps, UIModalElement>({
  tag: 'ui-modal',
  setup({ elRef, slots }) {
    const target = shallowRef<HTMLElement | null>(null)

    const resolveTarget = (): void => {
      const content = elRef.value?.content
      if (content && content !== target.value) target.value = content
    }

    return {
      // Place the content before the first show(), which copies it into the modal.
      beforeFirstSync: async () => {
        resolveTarget()
        await nextTick()
      },
      // Re-read in case App Bridge replaced `content` (UNVERIFIED whether it does).
      onShow: resolveTarget,
      children: () => {
        const { titleBar, saveBar, content } = splitModalChildren(
          slots.default?.() ?? [],
          (type) => type === TitleBar,
          (type) => type === SaveBar,
        )
        return [
          titleBar,
          saveBar,
          h('div', null, target.value ? [h(Teleport, { to: target.value }, content)] : []),
        ]
      },
    }
  },
})
