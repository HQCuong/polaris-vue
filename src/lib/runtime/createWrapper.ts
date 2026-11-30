import { defineComponent, h, type VNode } from 'vue'
import { vModelOverrides } from '../overrides'
import { assignSlot } from './slotChildren'

/**
 * Describes a single prop derived from the Custom Elements Manifest.
 */
export interface ComponentPropMeta {
  /** camelCase JS property name (e.g. `accessibilityLabel`). */
  name: string
  /** Lowercase HTML attribute name, or `null` when the prop is property-only. */
  attribute: string | null
  /** The manifest type text, verbatim (e.g. `"auto" | "primary" | "secondary"`). */
  type: string
}

/**
 * Describes a single Polaris web component, as derived from the manifest.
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
 * Derives `onX` event-listener props from an events shape `E` (e.g.
 * `{ click: MouseEvent }` -> `{ onClick?: (event: MouseEvent) => void }`), the way Vue's
 * template compiler maps `@click` to an `onClick` prop.
 */
export type EventListenerProps<E> = {
  [K in keyof E as `on${Capitalize<string & K>}`]?: (event: E[K]) => void
}

/**
 * A lightweight constructor-shaped type for the props of a generated wrapper component,
 * used purely so callers (and template type-checking) see the manifest-derived prop
 * and event-listener types. Deliberately not `DefineComponent<...>` — casting to that
 * type here trips a TS "two different types with this name" recursion error, since the
 * concrete component defined below is itself a `DefineComponent` instantiated with
 * different type args.
 */
export type WrapperComponent<P, E = UnknownRecord, El extends HTMLElement = HTMLElement> = {
  new (): {
    $props: Partial<P> & EventListenerProps<E> & { modelValue?: unknown }
    /**
     * The wrapped custom element's root DOM node, typed to include any imperative
     * methods declared on it (e.g. `ModalElement#showOverlay`). Vue single-root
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
    $props: Partial<P> & EventListenerProps<E>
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

function applyElementProperties(el: unknown, bindings: Array<[string, unknown]>): void {
  const target = el as UnknownRecord
  for (const [key, value] of bindings) {
    target[key] = value
  }
}

/**
 * Creates a Vue component that wraps a single Polaris custom element.
 *
 * - All manifest-derived props are declared so they don't leak into `$attrs`.
 * - Props that map to an HTML attribute are serialized onto the element as attributes
 *   (booleans render as an empty-string attribute when `true` or written as a bare attribute,
 *   and are omitted otherwise).
 * - Props that are property-only (no matching attribute) are assigned directly as DOM
 *   properties on the element once it is mounted/updated.
 * - Any remaining `$attrs` (class, style, aria-*, native event listeners, arbitrary
 *   attributes) are passed straight through to the underlying element.
 * - When the tag has a v-model mapping in `overrides.ts`, a `modelValue` prop is
 *   accepted and an `update:modelValue` event is emitted from the mapped DOM event.
 */
export function createWrapper<
  P extends object = UnknownRecord,
  E extends object = UnknownRecord,
  El extends HTMLElement = HTMLElement,
>(meta: ComponentMeta): WrapperComponent<P, E, El> {
  const vModel = vModelOverrides[meta.tagName]

  const propsDef: Record<string, { type: null; default: undefined }> = {}
  for (const prop of meta.props) {
    propsDef[prop.name] = { type: null, default: undefined }
  }
  if (vModel) {
    propsDef.modelValue = { type: null, default: undefined }
  }

  const component = defineComponent({
    name: meta.tagName,
    inheritAttrs: false,
    props: propsDef,
    emits: vModel ? ['update:modelValue'] : [],
    setup(props, { attrs, slots, emit }) {
      return () => {
        const finalAttrs: UnknownRecord = { ...attrs }
        const propertyBindings: Array<[string, unknown]> = []
        const typedProps = props as UnknownRecord

        for (const prop of meta.props) {
          const value = typedProps[prop.name]
          if (value === undefined) continue
          if (prop.attribute) {
            if (prop.type === 'boolean') {
              if (isBooleanOn(value)) finalAttrs[prop.attribute] = ''
            } else {
              finalAttrs[prop.attribute] = value
            }
          } else {
            propertyBindings.push([prop.name, value])
          }
        }

        if (vModel) {
          const modelValue = typedProps.modelValue
          if (modelValue !== undefined) {
            const propMeta = meta.props.find((prop) => prop.name === vModel.prop)
            if (propMeta?.attribute) {
              if (propMeta.type === 'boolean') {
                if (isBooleanOn(modelValue)) finalAttrs[propMeta.attribute] = ''
              } else {
                finalAttrs[propMeta.attribute] = modelValue
              }
            } else {
              propertyBindings.push([vModel.prop, modelValue])
            }
          }

          const eventKey = `on${vModel.event.charAt(0).toUpperCase()}${vModel.event.slice(1)}`
          const existing = finalAttrs[eventKey]
          const userListeners = (
            Array.isArray(existing) ? existing : existing ? [existing] : []
          ) as Array<(event: Event) => void>
          finalAttrs[eventKey] = (event: Event) => {
            // `currentTarget` is the wrapped element; `target` may be a nested element
            // the event bubbled up from.
            const source = (event.currentTarget ?? event.target) as unknown as UnknownRecord
            emit('update:modelValue', source[vModel.prop])
            for (const listener of userListeners) listener(event)
          }
        }

        if (propertyBindings.length > 0) {
          finalAttrs.onVnodeMounted = (vnode: { el: unknown }) => {
            applyElementProperties(vnode.el, propertyBindings)
          }
          finalAttrs.onVnodeUpdated = (vnode: { el: unknown }) => {
            applyElementProperties(vnode.el, propertyBindings)
          }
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

  return component as unknown as WrapperComponent<P, E, El>
}
