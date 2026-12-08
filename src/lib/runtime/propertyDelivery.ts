import type { UnknownRecord } from './types.js'
import { keepsTypedValue, recordModelValue, type ModelWrite } from './vModel.js'

// Delivery of `property` props (see `PropKind`) to the element as DOM properties: waiting
// for a late tag definition, resetting properties a render no longer sets, and skipping
// writes that would change nothing or overwrite the text being typed. Per-element state
// lives in the two maps below.

/**
 * Property values waiting for their element's tag to be defined, per element. Only the
 * latest render's values are kept, so a value set before the runtime loaded never
 * overwrites a newer one.
 */
const pendingProperties = new WeakMap<Element, Map<string, unknown>>()

/**
 * The property values each element last received. A property that was set and is now
 * left out (the bound value became `undefined`) is reset, so clearing a v-model or a
 * `:value` binding clears the element instead of leaving the old value on it.
 */
const deliveredProperties = new WeakMap<Element, Map<string, unknown>>()

/**
 * Adds a reset for every property the element received last time and that this render no
 * longer sets. `undefined` restores the element's default (checked in polaris-2.js for every
 * property); an array property is reset to `[]` instead, as `<s-choice-list>` throws on an
 * undefined `values`.
 */
function withResets(
  values: Map<string, unknown>,
  previous: Map<string, unknown> | undefined,
): Map<string, unknown> {
  if (!previous) return values
  let result = values
  for (const [key, old] of previous) {
    if (values.has(key)) continue
    if (result === values) result = new Map(values)
    result.set(key, Array.isArray(old) ? [] : undefined)
  }
  return result
}

/** Same value, or two arrays with the same items: an array value is a fresh copy each render. */
function isSameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  return (
    Array.isArray(a) &&
    Array.isArray(b) &&
    a.length === b.length &&
    a.every((item, index) => Object.is(item, b[index]))
  )
}

/**
 * Writes `values` on the defined element, skipping a value it already holds and the model
 * property while it holds what the user is typing (see `keepsTypedValue`). `last` is the
 * previous render's model value, `previous` the values the element received last time.
 */
function assignProperties(
  el: Element,
  values: Map<string, unknown>,
  model?: ModelWrite,
  last?: unknown,
  previous?: Map<string, unknown>,
): void {
  const target = el as unknown as UnknownRecord
  for (const [key, value] of values) {
    // An array the element holds may be one the caller then changed in place (a ref set to
    // `$event.currentTarget.values`): it reads back the new items, but the element was never
    // told. Skip an array only when it also equals what this element was last given.
    if (
      isSameValue(target[key], value) &&
      (!Array.isArray(value) || isSameValue(previous?.get(key), value))
    )
      continue
    if (model && key === model.prop && keepsTypedValue(el, target[key], model, last)) continue
    target[key] = value
  }
}

/**
 * Assigns the `property` props of one render (`rendered`, by property name) on the
 * element, plus a reset for each one the previous render set and this one does not. Called
 * from `onVnodeMounted` / `onVnodeUpdated`, which run after the element's children are
 * mounted (so `<s-select>` already has its options when it receives `value`). `model` is
 * the render's v-model, when the wrapper has one.
 *
 * When the tag is not defined yet (the Polaris runtime loads after the app mounted), the
 * values wait for `customElements.whenDefined(tag)`. Assigning them earlier would create
 * own properties on the un-upgraded element, which the upgrade then ignores or which
 * shadow the element's own accessors.
 */
export function deliverProperties(
  el: Element,
  tagName: string,
  rendered: Map<string, unknown>,
  model?: ModelWrite,
): void {
  const previous = deliveredProperties.get(el)
  deliveredProperties.set(el, rendered)
  const values = withResets(rendered, previous)
  const last = recordModelValue(el, model)
  // Nothing to set and nothing waiting: no need to wait for the tag.
  if (values.size === 0 && !pendingProperties.has(el)) return
  if (typeof customElements === 'undefined' || customElements.get(tagName)) {
    pendingProperties.delete(el)
    assignProperties(el, values, model, last, previous)
    return
  }
  const waiting = pendingProperties.has(el)
  pendingProperties.set(el, new Map(values))
  if (waiting) return
  void customElements.whenDefined(tagName).then(() => {
    const latest = pendingProperties.get(el)
    pendingProperties.delete(el)
    if (latest) assignProperties(el, latest)
    return undefined
  })
}
