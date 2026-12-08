import {
  defineComponent,
  h,
  type AllowedComponentProps,
  type ComponentCustomProps,
  type HTMLAttributes,
  type Slot,
  type VNode,
  type VNodeProps,
} from 'vue'
import { vModelOverrides } from '../overrides.js'
import { assignSlot } from './slotChildren.js'

/**
 * How a prop reaches the element, decided by the generator from the manifest:
 * - `attribute`: written under its attribute name, so Vue sets the attribute, or the
 *   property when the (defined) element has one.
 * - `boolean`: like `attribute`, as a bare attribute that is present when the prop is on.
 * - `property`: assigned as a DOM property once the element is defined (see
 *   `deliverProperties`), and also written as an attribute when the value is a string,
 *   number or boolean, for SSR and first paint. Used for arrays and objects, and for the
 *   v-model prop of every tag in `overrides.ts`.
 */
export type PropKind = 'attribute' | 'boolean' | 'property'

/**
 * Describes a single prop derived from the Custom Elements Manifest.
 * @internal
 */
export interface ComponentPropMeta {
  /** camelCase JS property name (e.g. `accessibilityLabel`). */
  name: string
  /** Lowercase HTML attribute name, or `null` when the prop is property-only. */
  attribute: string | null
  kind: PropKind
  /** A `property` prop whose manifest type is `boolean` (`''` counts as on). */
  boolean?: true
  /**
   * The prop shares its attribute with another prop and is the `default*` one
   * (`defaultValue` next to `value`): it is written with Vue's `^` key, so it always lands
   * on the attribute (the element's default) and never on the other prop's property.
   */
  forceAttribute?: true
}

/**
 * Describes a single Polaris web component, as derived from the manifest.
 * @internal
 */
export interface ComponentMeta {
  /** The custom element tag name (e.g. `s-button`). */
  tagName: string
  props: ComponentPropMeta[]
  events: string[]
  slots: string[]
}

type UnknownRecord = Record<string, unknown>

/**
 * The event a listener on element `El` receives: `Ev` with `currentTarget` typed as the
 * element, the way @shopify/polaris-types types its `CallbackEvent`. `currentTarget` is
 * the element the listener is attached to for as long as the listener runs (it is `null`
 * again after an `await`); `target` keeps its DOM type, since the event may come from an
 * element inside. With no element type (`El` left `unknown`), the event is `Ev` as is.
 */
export type ElementEvent<Ev, El = unknown> = unknown extends El ? Ev : Ev & { currentTarget: El }

/**
 * Derives `onX` event-listener props from an events shape `E` (e.g.
 * `{ click: MouseEvent }` -> `{ onClick?: (event: MouseEvent) => void }`), the way Vue's
 * template compiler maps `@click` to an `onClick` prop. With an element type `El`, each
 * event's `currentTarget` is typed as `El` (see `ElementEvent`).
 */
export type EventListenerProps<E, El = unknown> = string extends keyof E
  ? // A tag with no manifest events has `Record<string, never>` events: map it to no
    // listeners, rather than an `on${string}` index signature whose `never` event would
    // shadow the native listeners `FallthroughProps` adds (`@click` on `SBox`).
    Record<never, never>
  : {
      [K in keyof E as `on${Capitalize<string & K>}`]?: (event: ElementEvent<E[K], El>) => void
    }

/**
 * The `v-model` modifiers a wrapper accepts: `.lazy` (update on `change` instead of
 * `input`) everywhere, `.trim` and `.number` only for string models.
 */
export type ModelModifiers<M> = [M] extends [string]
  ? { lazy?: boolean; trim?: boolean; number?: boolean }
  : { lazy?: boolean }

/**
 * The `v-model` props of a wrapper whose model type is `M`. When `M` is `never` (the tag
 * has no v-model mapping in `overrides.ts`) the only key is `modelValue?: never`: Vue
 * templates accept unknown props as fallthrough attributes, so without it vue-tsc would
 * let `<SButton v-model="x">` through; with it, any bound value is a type error.
 *
 * A string model also takes a number in, for `.number`: Vue's `emit` turns the field's
 * string into a number when it parses, so the bound ref holds a number, which the wrapper
 * writes back as a string. The update stays typed `M`: vue-tsc does not tell the types
 * which modifiers are set, and the field's value is a string (`''` when it is empty, which
 * `.number` keeps as `''`), so a `.number` ref is typed `number | string`.
 *
 * `null` is taken too, for a ref that starts empty (`ref<string | null>(null)`): it resets
 * the element like `undefined`.
 */
export type ModelProps<M> = [M] extends [never]
  ? { modelValue?: never }
  : {
      modelValue?: ([M] extends [string] ? M | number : M) | null
      'onUpdate:modelValue'?: (value: M) => void
      modelModifiers?: ModelModifiers<M>
    }

/** The native event listeners of Vue's `HTMLAttributes` (`onClick`, `onKeydown`, ...). */
type NativeListenerKey = Extract<keyof HTMLAttributes, `on${string}`>

/** Those listeners, with each event's `currentTarget` typed as element `El`. */
type NativeListeners<El> = {
  [K in NativeListenerKey]?: NonNullable<HTMLAttributes[K]> extends (event: infer Ev) => unknown
    ? (event: ElementEvent<Ev, El>) => void
    : HTMLAttributes[K]
}

/**
 * What a component accepts besides its own props `Own`, for template type-checking with
 * `strictTemplates`: Vue's `key` and `ref`, `class` and `style`, and the HTML attributes,
 * `aria-*` and `data-*` attributes and native event listeners that fall through to the
 * element `El` (plus `slot`, for placing the element in a parent's named slot). A key of
 * `Own` keeps its own type: `Omit` drops the HTML attribute of the same name. Native
 * listeners get `currentTarget` typed as `El`. `data-*` is listed in both
 * spellings: vue-tsc camelizes attribute names on components (`data-test` is checked as
 * `dataTest`), while `h()` and TSX pass the hyphenated name.
 */
export type FallthroughProps<Own, El = unknown> = VNodeProps &
  AllowedComponentProps &
  ComponentCustomProps &
  Omit<HTMLAttributes, keyof Own | NativeListenerKey> &
  Omit<NativeListeners<El>, keyof Own> & {
    slot?: string
    [data: `data-${string}`]: unknown
    // vue-tsc checks `data-test` as `dataTest` too. `Capitalize<string>` also matches the
    // empty string, so a bare `data` is ruled out on its own.
    [data: `data${Capitalize<string>}`]: unknown
    data?: never
  }

type WrapperSlots<S extends string> = { default?: Slot } & { [K in S]?: Slot }

type WrapperOwnProps<P, E, El, M> = Partial<P> & EventListenerProps<E, El> & ModelProps<M>

/**
 * A lightweight constructor-shaped type for the props of a generated wrapper component,
 * used purely so callers (and template type-checking) see the manifest-derived prop
 * and event-listener types. Deliberately not `DefineComponent<...>` — casting to that
 * type here trips a TS "two different types with this name" recursion error, since the
 * concrete component defined below is itself a `DefineComponent` instantiated with
 * different type args.
 *
 * `M` is the v-model type; the default `never` means the wrapper has no v-model. `S` is
 * the union of its named slots (`never` for none; the default `string` allows any name).
 */
export type WrapperComponent<
  P,
  E = UnknownRecord,
  El extends HTMLElement = HTMLElement,
  M = never,
  S extends string = string,
> = {
  new (): {
    $props: WrapperOwnProps<P, E, El, M> & FallthroughProps<WrapperOwnProps<P, E, El, M>, El>
    /**
     * The element's named slots from the manifest (`S`), so a misspelled
     * `<template #primry-action>` is a type error. The default slot is always accepted:
     * the manifest leaves it out of some elements whose content is still used.
     */
    $slots: WrapperSlots<S>
    /**
     * The wrapped custom element's root DOM node, typed as the element (`TextFieldElement`,
     * `ModalElement`, ...): its properties and imperative methods
     * (e.g. `ModalElement#showOverlay`). Vue single-root
     * components' `$el` IS the root element at runtime, so this is truthful typing —
     * no runtime shim is involved.
     */
    $el: El
  }
}

/**
 * The type of a raw `<s-*>` tag in a Vue template, used by the opt-in
 * `polaris-vue-elements/elements` augmentation of Vue's `GlobalComponents`. Same props
 * and event listeners as the wrapper, but no `modelValue`: `v-model` on a raw custom
 * element doesn't go through the wrapper's property/event mapping, so only the wrapper
 * components support it.
 */
export type PolarisElementTag<P, E = UnknownRecord, El extends HTMLElement = HTMLElement> = {
  new (): {
    $props: Partial<P> &
      EventListenerProps<E, El> &
      FallthroughProps<Partial<P> & EventListenerProps<E, El>, El>
    $el: El
  }
}

/**
 * A boolean prop is on for `true` and for the empty string. Vue hands a bare attribute
 * (`<SButton disabled />`) to a prop declared without a Boolean type as `''`, which is falsy
 * but means "present" under HTML's boolean-attribute rules.
 */
function isBooleanOn(value: unknown): boolean {
  return value === '' || Boolean(value)
}

function isPrimitive(value: unknown): value is string | number | boolean {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

/** Writes an attribute value: booleans as a bare attribute when on, removed when off. */
function setAttributeValue(target: UnknownRecord, key: string, value: unknown): void {
  if (typeof value === 'boolean') {
    if (value) target[key] = ''
    else delete target[key]
  } else {
    target[key] = value
  }
}

/**
 * Property values waiting for their element's tag to be defined, per element. Only the
 * latest render's values are kept, so a value set before the runtime loaded never
 * overwrites a newer one.
 */
const pendingProperties = new WeakMap<Element, Map<string, unknown>>()

/**
 * The v-model of one render: the property it binds, the bound value as the parent holds
 * it (a number with `.number`, before the wrapper turns it into a string) and the
 * modifiers. `assignProperties` uses it to leave alone what the user is typing.
 */
interface ModelWrite {
  prop: string
  value: unknown
  number: boolean
  trim: boolean
  lazy: boolean
}

/** The model value each element last received, for the `.lazy` check below. */
const lastModelValues = new WeakMap<Element, unknown>()

/** Vue's `looseToNumber`: the number a string parses to, or the string when it does not. */
function looseToNumber(value: string): number | string {
  const parsed = Number.parseFloat(value)
  return Number.isNaN(parsed) ? value : parsed
}

/** Elements whose IME composition has started and not ended. */
const composingElements = new WeakSet<Element>()

/**
 * The value each element's composition ended with, until the next task: Safari and Firefox
 * fire one more (non-composing) `input` right after `compositionend`, with the same text,
 * which must not update the model a second time.
 */
const composedValues = new WeakMap<Element, unknown>()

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
 * and a `.lazy` model that has not changed are left as typed.
 */
function keepsTypedValue(el: Element, current: unknown, model: ModelWrite, last: unknown): boolean {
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
  el: Element,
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
 * Assigns `property` props on the element. Called from `onVnodeMounted` /
 * `onVnodeUpdated`, which run after the element's children are mounted (so `<s-select>`
 * already has its options when it receives `value`).
 *
 * When the tag is not defined yet (the Polaris runtime loads after the app mounted), the
 * values wait for `customElements.whenDefined(tag)`. Assigning them earlier would create
 * own properties on the un-upgraded element, which the upgrade then ignores or which
 * shadow the element's own accessors.
 */
function deliverProperties(
  el: Element,
  tagName: string,
  rendered: Map<string, unknown>,
  model?: ModelWrite,
): void {
  const previous = deliveredProperties.get(el)
  deliveredProperties.set(el, rendered)
  const values = withResets(el, rendered, previous)
  // Every render records its model value, also while the tag is undefined, so the `.lazy`
  // check compares against the previous render even right after a late definition.
  const last = lastModelValues.get(el)
  if (model) lastModelValues.set(el, model.value)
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

/**
 * Creates a Vue component that wraps a single Polaris custom element.
 *
 * - All manifest-derived props are declared so they don't leak into `$attrs`.
 * - Each prop reaches the element according to its `kind` (see `PropKind`): `attribute`
 *   and `boolean` props go into the vnode under their attribute name, `property` props are
 *   assigned as DOM properties once the element is defined (plus an attribute for
 *   primitive values, so SSR and first paint show them). A `forceAttribute` prop (the
 *   `default*` half of a shared attribute) uses Vue's `^` key so it stays an attribute; when
 *   its controlled sibling is set too, the controlled value wins that attribute.
 * - Any remaining `$attrs` (class, style, aria-*, native event listeners, arbitrary
 *   attributes) are passed straight through to the underlying element.
 * - When the tag has a v-model mapping in `overrides.ts`, `modelValue` and `modelModifiers`
 *   props are accepted and an `update:modelValue` event is emitted from the mapped DOM
 *   event (`change` instead of `input` with `.lazy`, when the element has a `change`
 *   event). `.trim` and `.number` are applied by Vue's `emit` itself, which reads the
 *   modifiers from the vnode; declaring `modelModifiers` only keeps it off the element.
 *
 * @internal
 */
export function createWrapper<
  P extends object = UnknownRecord,
  E extends object = UnknownRecord,
  El extends HTMLElement = HTMLElement,
  M = never,
  S extends string = string,
>(meta: ComponentMeta): WrapperComponent<P, E, El, M, S> {
  const vModel = vModelOverrides[meta.tagName]

  const propsDef: Record<string, { type: null; default: undefined }> = {}
  for (const prop of meta.props) {
    propsDef[prop.name] = { type: null, default: undefined }
  }
  if (vModel) {
    propsDef.modelValue = { type: null, default: undefined }
    propsDef.modelModifiers = { type: null, default: undefined }
  }

  // Every render delivers, even one that sets no property, so a cleared one is reset.
  const hasProperties = meta.props.some((prop) => prop.kind === 'property')

  const component = defineComponent({
    name: meta.tagName,
    inheritAttrs: false,
    props: propsDef,
    emits: vModel ? ['update:modelValue'] : [],
    setup(props, { attrs, slots, emit }) {
      return () => {
        const finalAttrs: UnknownRecord = { ...attrs }
        const properties = new Map<string, unknown>()
        // Attributes of `property` props, written after the loop so they win over a
        // `forceAttribute` sibling on the same attribute.
        const controlledAttributes: Array<[string, unknown]> = []
        const typedProps = props as UnknownRecord
        let modelWrite: ModelWrite | undefined

        for (const prop of meta.props) {
          // `null` means "not set", as for Vue's own DOM props: the element is reset
          // instead of being handed a `null` (which `<s-choice-list>` rejects).
          let value = typedProps[prop.name] ?? undefined
          // A v-model that is unset while the plain prop is unset too still guards the
          // text being typed: a model that maps an empty field to `undefined` must not have
          // its reset wipe a space the user just typed.
          if (
            vModel &&
            prop.name === vModel.prop &&
            (typedProps.modelValue != null || value === undefined)
          ) {
            value = typedProps.modelValue ?? undefined
            const modifiers = typedProps.modelModifiers as Record<string, unknown> | undefined
            modelWrite = {
              prop: prop.name,
              value,
              number: Boolean(modifiers?.number),
              trim: Boolean(modifiers?.trim),
              lazy: Boolean(modifiers?.lazy),
            }
            // A `.number` ref holds a number; the field's value is a string, and the Polaris
            // runtime keeps a number it is given as a number until the user types.
            if (typeof value === 'number') value = Number.isNaN(value) ? '' : String(value)
          }
          if (value === undefined) continue

          if (prop.kind === 'property') {
            if (prop.boolean) value = isBooleanOn(value)
            // A copy: reading every item makes an in-place change (`values.push(x)`)
            // re-render the wrapper, and the element never holds the caller's array, so the
            // copy differs from what it has whenever the caller's array changed.
            if (Array.isArray(value)) value = [...(value as unknown[])]
            properties.set(prop.name, value)
            if (prop.attribute && isPrimitive(value)) {
              controlledAttributes.push([`^${prop.attribute}`, value])
            }
            continue
          }

          const key = prop.attribute
            ? prop.forceAttribute
              ? `^${prop.attribute}`
              : prop.attribute
            : prop.name
          if (prop.kind === 'boolean') {
            if (isBooleanOn(value)) finalAttrs[key] = ''
          } else {
            finalAttrs[key] = value
          }
        }

        for (const [key, value] of controlledAttributes) {
          setAttributeValue(finalAttrs, key, value)
        }

        if (vModel) {
          const modifiers = typedProps.modelModifiers as Record<string, unknown> | undefined
          const modelEvent =
            modifiers?.lazy && meta.events.includes('change') ? 'change' : vModel.event
          // `currentTarget` is the wrapped element; `target` may be a nested element the
          // event bubbled up from.
          const sourceOf = (event: Event) =>
            (event.currentTarget ?? event.target) as unknown as UnknownRecord
          const update = (event: Event) => emit('update:modelValue', sourceOf(event)[vModel.prop])
          addListener(finalAttrs, modelEvent, (event) => {
            if (modelEvent === 'input') {
              if (isComposing(event)) return
              const el = event.currentTarget as Element | null
              if (el && composedValues.has(el)) {
                const composed = composedValues.get(el)
                composedValues.delete(el)
                if (Object.is(sourceOf(event)[vModel.prop], composed)) return
              }
            }
            update(event)
          })
          if (vModel.event === 'input') {
            // Like Vue's `vModelText`: while an IME composes a character (Vietnamese,
            // Chinese, Japanese, ...), the model waits for the finished text instead of
            // taking each step ("v", "vi", "việ"), and a re-render leaves the text being
            // composed alone (see `assignProperties`). The last `input` of a composition
            // fires while it is still composing, so the end of it updates the model.
            // Tracked with `.lazy` too, so switching it mid-composition leaves no element
            // marked as composing. Only the field's own composition counts: one in a
            // light-DOM child (`target` is that child) is not the field's text.
            addListener(finalAttrs, 'compositionstart', (event) => {
              if (event.target === event.currentTarget)
                composingElements.add(event.currentTarget as Element)
            })
            addListener(finalAttrs, 'compositionend', (event) => {
              if (event.target !== event.currentTarget) return
              const el = event.currentTarget as Element
              composingElements.delete(el)
              if (modelEvent !== 'input') return
              update(event)
              const composed = sourceOf(event)[vModel.prop]
              composedValues.set(el, composed)
              // Only this composition's entry: a newer one may have replaced it meanwhile.
              setTimeout(() => {
                if (Object.is(composedValues.get(el), composed)) composedValues.delete(el)
              })
            })
          }
        }

        if (hasProperties) {
          const deliver = (vnode: VNode) => {
            if (vnode.el)
              deliverProperties(vnode.el as Element, meta.tagName, properties, modelWrite)
          }
          finalAttrs.onVnodeMounted = deliver
          finalAttrs.onVnodeUpdated = deliver
        }

        const children: VNode[] = []
        if (slots.default) children.push(...slots.default())
        // Forward every user-provided named slot under the name the caller used, rather than
        // gating on `meta.slots` (the manifest-derived list): manifest slot names can drift
        // from the live element, and this also supports slots the manifest doesn't document.
        for (const slotName of Object.keys(slots)) {
          if (slotName === 'default') continue
          const slotFn = slots[slotName]
          if (!slotFn) continue
          children.push(...assignSlot(slotFn(), slotName))
        }

        return h(meta.tagName, finalAttrs, children)
      }
    },
  })

  return component as unknown as WrapperComponent<P, E, El, M, S>
}
