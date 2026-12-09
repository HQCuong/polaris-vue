import type {
  AllowedComponentProps,
  ComponentCustomProps,
  HTMLAttributes,
  Slot,
  VNodeProps,
} from 'vue'

// The type-level API of the wrappers: the component metadata the generator emits, and the
// prop, event, v-model, slot and fallthrough types that template type-checking sees.
// Types only; `createWrapper.ts` re-exports the public ones.

/**
 * How a prop reaches the element, decided by the generator from the manifest:
 * - `attribute`: written under its attribute name, so Vue sets the attribute, or the
 *   property when the (defined) element has one.
 * - `boolean`: like `attribute`, as a bare attribute that is present when the prop is on.
 * - `property`: assigned as a DOM property once the element is defined (see
 *   `deliverProperties` in `propertyDelivery.ts`), and also written as an attribute when
 *   the value is a string, number or boolean, for SSR and first paint. Used for arrays and
 *   objects, and for the v-model prop of every tag in `overrides.ts`.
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

/** @internal */
export type UnknownRecord = Record<string, unknown>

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

/** The slots a wrapper accepts: the default slot, plus the named slots `S`. */
type WrapperSlots<S extends string> = { default?: Slot } & { [K in S]?: Slot }

/** A wrapper's own props: element props `P`, listeners for events `E`, and the v-model. */
type WrapperOwnProps<P, E, El, M> = Partial<P> & EventListenerProps<E, El> & ModelProps<M>

/**
 * A lightweight constructor-shaped type for the props of a generated wrapper component,
 * used purely so callers (and template type-checking) see the manifest-derived prop
 * and event-listener types. Deliberately not `DefineComponent<...>` — casting to that
 * type here trips a TS "two different types with this name" recursion error, since the
 * concrete component built by `createWrapper` is itself a `DefineComponent` instantiated with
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
 * components support it. `T` is the tag name, which picks the tag's `RawTagAttributes`.
 */
export type PolarisElementTag<
  P,
  E = UnknownRecord,
  El extends HTMLElement = HTMLElement,
  T extends string = string,
> = {
  new (): {
    $props: Partial<P> &
      EventListenerProps<E, El> &
      TagAttributes<T> &
      FallthroughProps<Partial<P> & EventListenerProps<E, El> & TagAttributes<T>, El>
    $el: El
  }
}

/**
 * Attributes that another Shopify surface documents on a raw `<s-*>` tag, keyed by tag
 * name. They are not Polaris props: the element has no such property, so they are left
 * out of the wrapper's props and of the element type, and only a raw tag accepts them.
 * Empty here; an opt-in types entry adds to it: the App Bridge one adds `rel="home"` to
 * `s-link`, for the home link of the app nav.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface RawTagAttributes {}

/** The extra attributes of tag `T` in `RawTagAttributes`, or none. */
type TagAttributes<T extends string> = [T] extends [keyof RawTagAttributes]
  ? RawTagAttributes[T]
  : unknown
