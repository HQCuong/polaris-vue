import { vi } from 'vitest'

// Stand-ins for the elements the App Bridge script defines, shaped after the element
// interfaces in `@shopify/app-bridge-types` (`UIModalElement`, `UISaveBarElement`,
// `SAppWindowElement`). The real script is not available in jsdom.
//
// `customElements.define` runs once per tag per realm. Vitest gives every spec file its
// own jsdom window, so each file decides which tags it defines and when.

/**
 * `show()`/`hide()` return promises and dispatch `show`/`hide` when the state changes,
 * like the real elements. Both are `vi.fn` spies.
 */
export class OverlayStub extends HTMLElement {
  shown = false
  /** Calls in order, for asserting what happened before what. */
  log: string[] = []

  show = vi.fn<() => Promise<void>>(async () => {
    this.log.push('show()')
    if (this.shown) return
    this.shown = true
    this.dispatchEvent(new Event('show'))
  })

  hide = vi.fn<() => Promise<void>>(async () => {
    this.log.push('hide()')
    if (!this.shown) return
    this.shown = false
    this.dispatchEvent(new Event('hide'))
  })
}

/** `ui-modal`: also exposes `content`, the element the wrapper teleports into. */
export class ModalStub extends OverlayStub {
  content: HTMLElement = document.createElement('div')
}

/** `ui-save-bar`: also exposes the `discardConfirmation` property. */
export class SaveBarStub extends OverlayStub {
  #discardConfirmation = false

  get discardConfirmation(): boolean {
    return this.#discardConfirmation
  }

  set discardConfirmation(value: boolean) {
    this.log.push(`discardConfirmation=${value}`)
    this.#discardConfirmation = value
  }
}

/** `s-app-window`. */
export class AppWindowStub extends OverlayStub {}

export function defineModalStub(): void {
  customElements.define('ui-modal', ModalStub)
}

export function defineSaveBarStub(): void {
  customElements.define('ui-save-bar', SaveBarStub)
}

export function defineAppWindowStub(): void {
  customElements.define('s-app-window', AppWindowStub)
}
