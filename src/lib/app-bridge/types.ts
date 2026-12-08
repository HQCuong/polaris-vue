import type { VNode } from 'vue'
import type {
  SAppWindowAttributes,
  UIModalAttributes,
  UINavMenuAttributes,
  UISaveBarAttributes,
  UITitleBarAttributes,
} from '@shopify/app-bridge-types'
import type { EventListenerProps, FallthroughProps } from '../runtime/createWrapper.js'

/**
 * Events that `ui-modal`, `ui-save-bar` and `s-app-window` dispatch
 * (`addEventListener(type: "show" | "hide", ...)` in `@shopify/app-bridge-types`).
 */
export interface OverlayEvents {
  show: Event
  hide: Event
}

export interface OverlayOpenProps {
  /**
   * Whether the element is shown. Mirrors `open` in `@shopify/app-bridge-react`.
   * Use `v-model:open` to keep it in sync when App Bridge closes the element.
   * @defaultValue false
   */
  open?: boolean
}

/**
 * Props of the `Modal` component (`ui-modal`). Note: the main `polaris-vue-elements`
 * entry also exports a `ModalProps`, for `SModal` (`s-modal`).
 */
export type ModalProps = Omit<UIModalAttributes, 'children'> & OverlayOpenProps
/**
 * The same type as `ModalProps`, under a name that doesn't clash with the main entry's
 * `ModalProps` (for `SModal`) when a file imports both.
 */
export type AppBridgeModalProps = ModalProps
/** Props of the `SaveBar` component (`ui-save-bar`). */
export type SaveBarProps = Omit<UISaveBarAttributes, 'children'> & OverlayOpenProps
/** Props of the `AppWindow` component (`s-app-window`). `src` is required. */
export type AppWindowProps = SAppWindowAttributes & OverlayOpenProps
/** Props of the `TitleBar` component (`ui-title-bar`). */
export type TitleBarProps = Omit<UITitleBarAttributes, 'children'>
/** Props of the `NavMenu` component (`ui-nav-menu`). */
export type NavMenuProps = Omit<UINavMenuAttributes, 'children'>

/** Default slot of a component that renders children. */
export interface DefaultSlot {
  default?: () => VNode[]
}

/**
 * Constructor-shaped component type, in the style of `WrapperComponent` in
 * `runtime/createWrapper.ts`, for `Modal`, `SaveBar` and `AppWindow`. `El` is not
 * constrained to `HTMLElement`: App Bridge's element interfaces omit some
 * `HTMLElement` members (for example `UITitleBarElement` omits `title`).
 */
export type OverlayComponent<P, El, S = DefaultSlot> = {
  new (): {
    $props: OverlayOwnProps<P, El> & FallthroughProps<OverlayOwnProps<P, El>, El>
    $slots: S
    $el: El
  }
}

type OverlayOwnProps<P, El> = P &
  EventListenerProps<OverlayEvents, El> & {
    'onUpdate:open'?: (open: boolean) => void
  }

/** Constructor-shaped component type for `TitleBar` and `NavMenu`. */
export type PassThroughComponent<P, El> = {
  new (): {
    $props: P & FallthroughProps<P, El>
    $slots: DefaultSlot
    $el: El
  }
}

/**
 * The type of a raw App Bridge tag in a Vue template, used by the opt-in
 * `polaris-vue-elements/app-bridge/elements` augmentation of `GlobalComponents`.
 */
export type AppBridgeElementTag<P, E = Record<string, never>, El = HTMLElement> = {
  new (): {
    $props: P & EventListenerProps<E, El> & FallthroughProps<P & EventListenerProps<E, El>, El>
    $el: El
  }
}

declare module 'vue' {
  // Mirrors the `React.ButtonHTMLAttributes` / `AnchorHTMLAttributes` augmentation in
  // `@shopify/app-bridge-types`: buttons and links inside `ui-title-bar` and
  // `ui-save-bar` (the children of `TitleBar` and `SaveBar`) take `variant`, `tone` and
  // `loading`. Part of this entry, not only of `app-bridge/elements`, so that templates
  // using the components type-check under `strictTemplates` without the raw-tag types.
  interface ButtonHTMLAttributes {
    variant?: HTMLButtonElement['variant']
    tone?: HTMLButtonElement['tone']
    loading?: HTMLButtonElement['loading']
  }
  interface AnchorHTMLAttributes {
    variant?: HTMLAnchorElement['variant']
    tone?: HTMLAnchorElement['tone']
    loading?: HTMLAnchorElement['loading']
  }
}
