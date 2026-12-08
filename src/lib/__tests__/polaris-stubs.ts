// Stand-ins for the Polaris form elements, for specs that check what the wrapper writes to
// the element. The real runtime (polaris-2.js) is not available in jsdom.
//
// `customElements.define` runs once per tag per realm. Vitest gives every spec file its
// own jsdom window, so each file decides which tags it defines and when.

/** How a stand-in element behaves; see `stubElement`. */
export interface StubOptions {
  /** The value the property holds before anything is written (`undefined` by default). */
  initial?: unknown
  /**
   * Writing `undefined` restores `initial`, as on the real elements, and throws for an
   * array property, like `<s-choice-list>` on an undefined `values`. Off by default: the
   * element then holds whatever it is given.
   */
  resets?: boolean
  /** `defaultValue` reflects the `value` attribute, the way the real fields behave. */
  defaultValue?: boolean
}

/** A stand-in element made by `stubElement`. */
export interface StubElement extends HTMLElement {
  /**
   * What the property holds. Setting it directly changes the value without logging a
   * write, the way typing in the field does.
   */
  stored: unknown
  /** Every value assigned through the property, in order (the wrapper's writes). */
  writes: unknown[]
}

/**
 * A class for `customElements.define` whose property `prop` keeps what it is given, as
 * the Polaris elements do, and logs every write to `writes`.
 */
export function stubElement(prop: string, options: StubOptions = {}) {
  const { initial, resets = false, defaultValue = false } = options
  class Stub extends HTMLElement {
    stored: unknown = initial
    writes: unknown[] = []
  }
  Object.defineProperty(Stub.prototype, prop, {
    configurable: true,
    get(this: StubElement) {
      return this.stored
    },
    set(this: StubElement, v: unknown) {
      if (resets && Array.isArray(initial) && v === undefined) throw new TypeError(prop)
      this.writes.push(v)
      this.stored = resets && v === undefined ? initial : v
    },
  })
  if (defaultValue) {
    Object.defineProperty(Stub.prototype, 'defaultValue', {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('value') ?? ''
      },
      set(this: HTMLElement, v: string) {
        this.setAttribute('value', v)
      },
    })
  }
  return Stub
}
