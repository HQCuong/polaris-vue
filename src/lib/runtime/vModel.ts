import type { VModelOverride } from '../overrides.js'
import type { UnknownRecord } from './types.js'

// v-model support for the wrappers: the modifiers, the value written to the element, the
// listeners that emit `update:modelValue`, and IME composition tracking. Per-element state
// lives in the maps below; `propertyDelivery.ts` asks `keepsTypedValue` before it writes
// the model property, so a re-render leaves the text being typed alone.

/** The model value each element last received, for the `.lazy` check in `keepsTypedValue`. */
const lastModelValues = new WeakMap<Element, unknown>()

/** Elements whose IME composition has started and not ended. */
const composingElements = new WeakSet<Element>()

/**
 * The value each element's composition ended with, until the next task: Safari and Firefox
 * fire one more (non-composing) `input` right after `compositionend`, with the same text,
 * which must not update the model a second time.
 */
const composedValues = new WeakMap<Element, unknown>()

/** The `v-model` modifiers the wrapper acts on, read from `modelModifiers`. */
export interface ModelFlags {
  number: boolean
  trim: boolean
  lazy: boolean
}

/**
 * The v-model of one render: the property it binds, the bound value as the parent holds
 * it (a number with `.number`, before the wrapper turns it into a string) and the
 * modifiers. `assignProperties` uses it to leave alone what the user is typing.
 */
export interface ModelWrite extends ModelFlags {
  prop: string
  value: unknown
}

/** A wrapper's v-model mapping from `overrides.ts`, with the modifiers of one render. */
export interface ModelBinding extends VModelOverride, ModelFlags {}

/**
 * The v-model of one render: the tag's mapping `binding` and the `modelModifiers` prop
 * (`undefined` when no modifier is set). Read once per render.
 */
export function readModelBinding(binding: VModelOverride, modifiers: unknown): ModelBinding {
  const flags = modifiers as Record<string, unknown> | undefined
  return {
    ...binding,
    number: Boolean(flags?.number),
    trim: Boolean(flags?.trim),
    lazy: Boolean(flags?.lazy),
  }
}

/**
 * The value to write to the element for model value `value`. A `.number` ref holds a
 * number; the field's value is a string, and the Polaris runtime keeps a number it is given
 * as a number until the user types.
 */
export function toElementValue(value: unknown): unknown {
  return typeof value === 'number' ? (Number.isNaN(value) ? '' : String(value)) : value
}

/**
 * Records the model value of this render for `el` and returns the one of the previous
 * render. Every render records its model value, also while the tag is undefined, so the
 * `.lazy` check compares against the previous render even right after a late definition.
 */
export function recordModelValue(el: Element, model: ModelWrite | undefined): unknown {
  const last = lastModelValues.get(el)
  if (model) lastModelValues.set(el, model.value)
  return last
}

/** Vue's `looseToNumber`: the number a string parses to, or the string when it does not. */
function looseToNumber(value: string): number | string {
  const parsed = Number.parseFloat(value)
  return Number.isNaN(parsed) ? value : parsed
}

/**
 * Whether an `input` event belongs to an unfinished composition. A real `InputEvent` says
 * so itself (and a `false` there also ends a composition whose `compositionend` was
 * missed); an element that re-dispatches `input` as a plain `Event` does not, so the
 * composition events decide then.
 */
function isComposing(event: Event): boolean {
  const el = event.currentTarget as Element | null
  if (typeof InputEvent !== 'undefined' && event instanceof InputEvent) {
    if (!event.isComposing && el) composingElements.delete(el)
    return event.isComposing
  }
  return el !== null && composingElements.has(el)
}

/**
 * Whether writing the model value back would only rewrite what the field already holds,
 * following `vModelText.beforeUpdate` in Vue's runtime-dom: with `.number` the field's text
 * parses to the model ("1." is 1, "-0" is -0), so writing "1" would erase the "." being
 * typed; and while the field has focus, `.trim` text that trims to the model ("hello ")
 * and a `.lazy` model that has not changed are left as typed. `last` is the model value of
 * the previous render (see `recordModelValue`).
 */
export function keepsTypedValue(
  el: Element,
  current: unknown,
  model: ModelWrite,
  last: unknown,
): boolean {
  // The model waits for a composition to end, so it is behind the field until then.
  if (composingElements.has(el)) return true
  if (typeof current !== 'string') return false
  const fieldValue = model.number && !/^0\d/.test(current) ? looseToNumber(current) : current
  if (fieldValue === (model.value ?? '')) return true
  const root = el.getRootNode() as Document | ShadowRoot
  if (root.activeElement !== el) return false
  if (model.lazy && model.value === last) return true
  return model.trim && current.trim() === (model.value ?? '')
}

/**
 * Runs `handler` for `eventName` on the element, before the listeners the caller bound to
 * the same event (one or several, as Vue merges them into an array).
 */
function addListener(
  attrs: UnknownRecord,
  eventName: string,
  handler: (event: Event) => void,
): void {
  const key = `on${eventName.charAt(0).toUpperCase()}${eventName.slice(1)}`
  const existing = attrs[key]
  const listeners = (Array.isArray(existing) ? existing : existing ? [existing] : []) as Array<
    (event: Event) => void
  >
  attrs[key] = (event: Event) => {
    handler(event)
    for (const listener of listeners) listener(event)
  }
}

// `currentTarget` is the wrapped element; `target` may be a nested element the event
// bubbled up from.
function sourceOf(event: Event): UnknownRecord {
  return (event.currentTarget ?? event.target) as unknown as UnknownRecord
}

/**
 * Adds the v-model listeners to the vnode props `attrs` of one render: `update` gets the
 * element's `binding.prop` value on `binding.event` (on `change` instead with `.lazy`, when
 * the element has a `change` event; `events` are the tag's manifest events). An `input`
 * model waits for an IME composition to end, and skips the duplicate `input` Safari and
 * Firefox fire after it.
 */
export function bindModel(
  attrs: UnknownRecord,
  binding: ModelBinding,
  events: readonly string[],
  update: (value: unknown) => void,
): void {
  const modelEvent = binding.lazy && events.includes('change') ? 'change' : binding.event
  addListener(attrs, modelEvent, (event) => {
    if (modelEvent === 'input') {
      if (isComposing(event)) return
      const el = event.currentTarget as Element | null
      if (el && composedValues.has(el)) {
        const composed = composedValues.get(el)
        composedValues.delete(el)
        if (Object.is(sourceOf(event)[binding.prop], composed)) return
      }
    }
    update(sourceOf(event)[binding.prop])
  })
  if (binding.event === 'input') {
    // Like Vue's `vModelText`: while an IME composes a character (Vietnamese,
    // Chinese, Japanese, ...), the model waits for the finished text instead of
    // taking each step ("v", "vi", "việ"), and a re-render leaves the text being
    // composed alone (see `keepsTypedValue`). The last `input` of a composition
    // fires while it is still composing, so the end of it updates the model.
    // Tracked with `.lazy` too, so switching it mid-composition leaves no element
    // marked as composing. Only the field's own composition counts: one in a
    // light-DOM child (`target` is that child) is not the field's text.
    addListener(attrs, 'compositionstart', (event) => {
      if (event.target === event.currentTarget)
        composingElements.add(event.currentTarget as Element)
    })
    addListener(attrs, 'compositionend', (event) => {
      if (event.target !== event.currentTarget) return
      const el = event.currentTarget as Element
      composingElements.delete(el)
      if (modelEvent !== 'input') return
      update(sourceOf(event)[binding.prop])
      const composed = sourceOf(event)[binding.prop]
      composedValues.set(el, composed)
      // Only this composition's entry: a newer one may have replaced it meanwhile.
      setTimeout(() => {
        if (Object.is(composedValues.get(el), composed)) composedValues.delete(el)
      })
    })
  }
}
