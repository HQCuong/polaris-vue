// Public entry of `polaris-vue-elements/app-bridge`: Vue counterparts of the
// `@shopify/app-bridge-react` 4.3.0 components and hook. Nothing in the main entry
// (`src/lib/index.ts`) imports from this folder, so apps that don't use App Bridge
// components never load this code.

// Same as app-bridge-react's `index.d.ts`: re-export every App Bridge type, which also
// brings the `shopify` global and the element interfaces into scope for importers.
export type * from '@shopify/app-bridge-types'

export { useAppBridge } from './useAppBridge.js'
export { Modal } from './Modal.js'
export { SaveBar } from './SaveBar.js'
export { AppWindow } from './AppWindow.js'
export { TitleBar } from './TitleBar.js'
export { NavMenu } from './NavMenu.js'
export type {
  AppBridgeModalProps,
  AppWindowProps,
  ModalProps,
  NavMenuProps,
  OverlayEvents,
  OverlayOpenProps,
  SaveBarProps,
  TitleBarProps,
} from './types.js'
