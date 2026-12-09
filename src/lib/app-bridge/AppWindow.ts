/// <reference types="@shopify/app-bridge-types" />
import { defineOverlay } from './define.js'
import type { AppWindowProps } from './types.js'

/**
 * Wrapper around the App Bridge `s-app-window` element, a fullscreen window that loads
 * `src` in an iframe. Mirrors `AppWindow` in `@shopify/app-bridge-react` 4.3.0: `open`
 * calls `show()`/`hide()`, `show`/`hide` events are emitted, and `hide()` runs on
 * unmount. It has no slot: `SAppWindowAttributes` defines no children.
 */
export const AppWindow = /*#__PURE__*/ defineOverlay<
  AppWindowProps,
  SAppWindowElement,
  Record<never, never>
>({ tag: 's-app-window' })
