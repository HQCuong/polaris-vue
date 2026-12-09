/// <reference types="@shopify/app-bridge-types" />
import { definePassThrough } from './define.js'
import type { TitleBarProps } from './types.js'

/**
 * Renders the App Bridge `ui-title-bar` element. `@shopify/app-bridge-react` 4.3.0
 * exports `TitleBar` as the bare tag name; this component adds prop typing and lets
 * `Modal` recognise it. `title` is always set as an attribute, as in Shopify's
 * examples (`UITitleBarElement` omits the `HTMLElement` `title` property).
 *
 * Shopify now documents `s-page` (`SPage`) for the page title bar; a `TitleBar` in a
 * `Modal` sets the modal's header and footer.
 *
 * @see https://shopify.dev/docs/api/app-bridge-library/react-components/titlebar
 */
export const TitleBar = /*#__PURE__*/ definePassThrough<TitleBarProps, UITitleBarElement>({
  tag: 'ui-title-bar',
  mapAttrs: ({ title, ...rest }) => (title === undefined ? rest : { ...rest, '^title': title }),
})
