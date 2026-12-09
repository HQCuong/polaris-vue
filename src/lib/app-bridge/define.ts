/// <reference types="@shopify/app-bridge-types" />
import {
  defineComponent,
  h,
  shallowRef,
  type ComponentObjectPropsOptions,
  type ShallowRef,
  type Slots,
  type VNodeArrayChildren,
} from 'vue'
import type { DefaultSlot, OverlayComponent, PassThroughComponent } from './types.js'
import {
  useOverlaySync,
  type OverlayElement,
  type OverlaySync,
  type OverlaySyncHooks,
} from './useOverlaySync.js'

/** What `defineOverlay` passes to a component's `setup`. */
export interface OverlaySetupContext<El> {
  /** `open` plus the component's extra props. */
  props: Readonly<{ open: boolean } & Record<string, unknown>>
  elRef: Readonly<ShallowRef<El | null>>
  slots: Slots
  sync: OverlaySync
}

/** What a component's `setup` returns: its sync hooks and the element's children. */
export interface OverlaySetup extends OverlaySyncHooks {
  /** The element's children, read on every render. None when omitted. */
  children?: () => VNodeArrayChildren | undefined
}

/**
 * Defines `Modal`, `SaveBar` or `AppWindow`: a component that renders `tag` with its
 * attributes, syncs the `open` prop with the element (`useOverlaySync`) and emits
 * `show`, `hide` and `update:open`. `props` adds props besides `open`.
 *
 * `setup` runs after the sync is wired, so it can use `sync`. The hooks it returns are
 * called through the sync, which reads them only after setup.
 */
export function defineOverlay<P, El extends OverlayElement, S = DefaultSlot>(options: {
  tag: string
  props?: ComponentObjectPropsOptions
  setup?: (context: OverlaySetupContext<El>) => OverlaySetup
}): OverlayComponent<P, El, S> {
  const { tag, setup } = options
  return defineComponent({
    name: tag,
    inheritAttrs: false,
    props: {
      // `open` first: when it changes together with an extra prop, Vue runs their
      // watchers in declaration order, so show()/hide() runs before the extra prop's.
      open: { type: Boolean, default: false },
      ...options.props,
    },
    emits: ['show', 'hide', 'update:open'],
    setup(props, { attrs, slots, emit }) {
      // Cast: `shallowRef`'s conditional return type stays unresolved for a generic `El`.
      const elRef = shallowRef(null) as ShallowRef<El | null>
      let own: OverlaySetup = {}
      const sync = useOverlaySync({
        tag,
        elRef,
        props,
        emit,
        beforeFirstSync: () => own.beforeFirstSync?.(),
        onShow: () => own.onShow?.(),
      })
      if (setup) own = setup({ props, elRef, slots, sync })
      return () => h(tag, { ...attrs, ref: elRef }, own.children?.())
    },
  }) as unknown as OverlayComponent<P, El, S>
}

/**
 * Defines `TitleBar` or `NavMenu`: a component that renders `tag` with its attributes
 * (passed through `mapAttrs` when given) and its default slot.
 */
export function definePassThrough<P, El>(options: {
  tag: string
  mapAttrs?: (attrs: Record<string, unknown>) => Record<string, unknown>
}): PassThroughComponent<P, El> {
  const { tag, mapAttrs } = options
  return defineComponent({
    name: tag,
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => h(tag, mapAttrs ? mapAttrs(attrs) : attrs, slots.default?.())
    },
  }) as unknown as PassThroughComponent<P, El>
}
