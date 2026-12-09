import { defineComponent, h, type VNode } from 'vue'
import { vModelOverrides } from '../overrides.js'
import { deliverProperties } from './propertyDelivery.js'
import { assignSlot } from './slotChildren.js'
import type { ComponentMeta, UnknownRecord, WrapperComponent } from './types.js'
import { bindModel, readModelBinding, toElementValue, type ModelWrite } from './vModel.js'

// The factory behind every generated wrapper. The type-level API lives in `types.ts`,
// property delivery in `propertyDelivery.ts`, v-model and IME handling in `vModel.ts`.
// The public types are re-exported here, where `src/lib/generated/*.ts`,
// `src/lib/index.ts` and `src/lib/app-bridge/types.ts` import them from.
export type {
  ComponentMeta,
  ComponentPropMeta,
  ElementEvent,
  EventListenerProps,
  FallthroughProps,
  ModelModifiers,
  ModelProps,
  PolarisElementTag,
  PropKind,
  WrapperComponent,
} from './types.js'

/**
 * A boolean prop is on for `true` and for the empty string. Vue hands a bare attribute
 * (`<SButton disabled />`) to a prop declared without a Boolean type as `''`, which is falsy
 * but means "present" under HTML's boolean-attribute rules. Exported only for a test: the
 * optional subpath entry keeps its own copy (sharing this module would make the build emit
 * a chunk shared by both entries), and the test checks that the two agree.
 */
export function isBooleanOn(value: unknown): boolean {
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
        const model = vModel && readModelBinding(vModel, typedProps.modelModifiers)
        let modelWrite: ModelWrite | undefined

        for (const prop of meta.props) {
          // `null` means "not set", as for Vue's own DOM props: the element is reset
          // instead of being handed a `null` (which `<s-choice-list>` rejects).
          let value: unknown = typedProps[prop.name] ?? undefined
          // A v-model that is unset while the plain prop is unset too still guards the
          // text being typed: a model that maps an empty field to `undefined` must not have
          // its reset wipe a space the user just typed.
          if (
            model &&
            prop.name === model.prop &&
            (typedProps.modelValue != null || value === undefined)
          ) {
            value = typedProps.modelValue ?? undefined
            modelWrite = { ...model, value }
            value = toElementValue(value)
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

        if (model)
          bindModel(finalAttrs, model, meta.events, (value) => emit('update:modelValue', value))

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
