/// <reference types="@shopify/app-bridge-types" />
import { definePassThrough } from './define.js'
import type { NavMenuProps } from './types.js'

/**
 * Renders the App Bridge `ui-nav-menu` element. `@shopify/app-bridge-react` 4.3.0
 * exports `NavMenu` as the bare tag name; this component adds typing.
 *
 * Shopify now documents `<s-app-nav>` for app navigation.
 *
 * @see https://shopify.dev/docs/api/app-bridge-library/react-components/navmenu
 */
export const NavMenu = /*#__PURE__*/ definePassThrough<NavMenuProps, UINavMenuElement>({
  tag: 'ui-nav-menu',
})
