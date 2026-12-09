// GENERATED from the "## Examples" sections of docs/app-bridge/*.md by
// e2e/admin/scripts/extract-examples.mjs. Do not edit: change the docs, then `npm run examples`.

/** Every docs example with code, by "<page>/<anchor>", with a lazy import of each file. */
export const examples = {
  "modal/example-confirm-delete": {
    page: "modal",
    anchor: "example-confirm-delete",
    title: "Confirm a destructive action",
    files: {
      "DocsExample.vue": () => import("./modal/example-confirm-delete/DocsExample.vue"),
    },
  },
  "modal/example-form-modal": {
    page: "modal",
    anchor: "example-form-modal",
    title: "A short form in a modal",
    files: {
      "DocsExample.vue": () => import("./modal/example-form-modal/DocsExample.vue"),
    },
  },
  "modal/example-src-modal": {
    page: "modal",
    anchor: "example-src-modal",
    title: "An editor in a src modal",
    files: {
      "editor-messages.ts": () => import("./modal/example-src-modal/editor-messages"),
      "ProductDescription.vue": () => import("./modal/example-src-modal/ProductDescription.vue"),
      "DescriptionEditor.vue": () => import("./modal/example-src-modal/DescriptionEditor.vue"),
    },
  },
  "modal/example-modal-by-id": {
    page: "modal",
    anchor: "example-modal-by-id",
    title: "Open a modal from another component",
    files: {
      "useModalById.ts": () => import("./modal/example-modal-by-id/useModalById"),
      "ShippingHelpModal.vue": () => import("./modal/example-modal-by-id/ShippingHelpModal.vue"),
      "RatesTable.vue": () => import("./modal/example-modal-by-id/RatesTable.vue"),
    },
  },
  "modal/example-show-hide-events": {
    page: "modal",
    anchor: "example-show-hide-events",
    title: "Refresh the page when a modal closes",
    files: {
      "DocsExample.vue": () => import("./modal/example-show-hide-events/DocsExample.vue"),
    },
  },
  "save-bar/example-settings-form": {
    page: "save-bar",
    anchor: "example-settings-form",
    title: "Settings page with a save bar",
    files: {
      "DocsExample.vue": () => import("./save-bar/example-settings-form/DocsExample.vue"),
    },
  },
  "save-bar/example-use-dirty-form": {
    page: "save-bar",
    anchor: "example-use-dirty-form",
    title: "A reusable dirty-form composable",
    files: {
      "useDirtyForm.ts": () => import("./save-bar/example-use-dirty-form/useDirtyForm"),
      "ShippingSettings.vue": () => import("./save-bar/example-use-dirty-form/ShippingSettings.vue"),
    },
  },
  "save-bar/example-leave-confirmation": {
    page: "save-bar",
    anchor: "example-leave-confirmation",
    title: "Ask before leaving with Vue Router",
    files: {
      "DocsExample.vue": () => import("./save-bar/example-leave-confirmation/DocsExample.vue"),
    },
  },
  "save-bar/example-data-save-bar": {
    page: "save-bar",
    anchor: "example-data-save-bar",
    title: "A form with data-save-bar",
    files: {
      "DocsExample.vue": () => import("./save-bar/example-data-save-bar/DocsExample.vue"),
    },
  },
  "save-bar/example-code-set-values": {
    page: "save-bar",
    anchor: "example-code-set-values",
    title: "Values that your code sets",
    files: {
      "DocsExample.vue": () => import("./save-bar/example-code-set-values/DocsExample.vue"),
    },
  },
  "title-bar/example-title-bar-in-modal": {
    page: "title-bar",
    anchor: "example-title-bar-in-modal",
    title: "Title and actions in a modal",
    files: {
      "DocsExample.vue": () => import("./title-bar/example-title-bar-in-modal/DocsExample.vue"),
    },
  },
  "title-bar/example-page-title-bar": {
    page: "title-bar",
    anchor: "example-page-title-bar",
    title: "The page title bar with s-page",
    files: {
      "DocsExample.vue": () => import("./title-bar/example-page-title-bar/DocsExample.vue"),
    },
  },
  "app-window/example-window-editor": {
    page: "app-window",
    anchor: "example-window-editor",
    title: "A full-screen editor",
    files: {
      "ProductList.vue": () => import("./app-window/example-window-editor/ProductList.vue"),
      "ProductEditor.vue": () => import("./app-window/example-window-editor/ProductEditor.vue"),
    },
  },
  "app-window/example-window-bulk-edit": {
    page: "app-window",
    anchor: "example-window-bulk-edit",
    title: "Bulk edit a selection",
    files: {
      "DocsExample.vue": () => import("./app-window/example-window-bulk-edit/DocsExample.vue"),
    },
  },
  "nav-menu/example-app-nav-routes": {
    page: "nav-menu",
    anchor: "example-app-nav-routes",
    title: "App nav from your Vue Router routes",
    files: {
      "router.ts": () => import("./nav-menu/example-app-nav-routes/router"),
      "App.vue": () => import("./nav-menu/example-app-nav-routes/App.vue"),
    },
  },
  "nav-menu/example-nav-menu-routes": {
    page: "nav-menu",
    anchor: "example-nav-menu-routes",
    title: "NavMenu from the same routes",
    files: {
      "DocsExample.vue": () => import("./nav-menu/example-nav-menu-routes/DocsExample.vue"),
    },
  },
  "nav-menu/example-admin-links": {
    page: "nav-menu",
    anchor: "example-admin-links",
    title: "Link to pages of the Shopify admin",
    files: {
      "DocsExample.vue": () => import("./nav-menu/example-admin-links/DocsExample.vue"),
    },
  },
  "nav-menu/example-navigate-from-code": {
    page: "nav-menu",
    anchor: "example-navigate-from-code",
    title: "Navigate from code",
    files: {
      "DocsExample.vue": () => import("./nav-menu/example-navigate-from-code/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-resource-picker": {
    page: "use-app-bridge",
    anchor: "example-resource-picker",
    title: "Pick products with the resource picker",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-resource-picker/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-picker": {
    page: "use-app-bridge",
    anchor: "example-picker",
    title: "Pick your app's own records",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-picker/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-toast": {
    page: "use-app-bridge",
    anchor: "example-toast",
    title: "Toasts for success, errors and undo",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-toast/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-loading": {
    page: "use-app-bridge",
    anchor: "example-loading",
    title: "Loading indicator around a request",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-loading/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-loading-route-change": {
    page: "use-app-bridge",
    anchor: "example-loading-route-change",
    title: "Loading indicator during route changes",
    files: {
      "example.ts": () => import("./use-app-bridge/example-loading-route-change/example"),
    },
  },
  "use-app-bridge/example-authenticated-fetch": {
    page: "use-app-bridge",
    anchor: "example-authenticated-fetch",
    title: "Requests to your backend",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-authenticated-fetch/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-config": {
    page: "use-app-bridge",
    anchor: "example-config",
    title: "Shop and locale from the config",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-config/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-admin-action": {
    page: "use-app-bridge",
    anchor: "example-admin-action",
    title: "An app-level composable",
    files: {
      "useAdminAction.ts": () => import("./use-app-bridge/example-admin-action/useAdminAction"),
      "DuplicateProduct.vue": () => import("./use-app-bridge/example-admin-action/DuplicateProduct.vue"),
    },
  },
  "use-app-bridge/example-optional-scopes": {
    page: "use-app-bridge",
    anchor: "example-optional-scopes",
    title: "Ask for an optional access scope",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-optional-scopes/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-intents": {
    page: "use-app-bridge",
    anchor: "example-intents",
    title: "Create or edit a resource in the admin",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-intents/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-review-request": {
    page: "use-app-bridge",
    anchor: "example-review-request",
    title: "Ask for a review after a success",
    files: {
      "example.ts": () => import("./use-app-bridge/example-review-request/example"),
    },
  },
  "use-app-bridge/example-support-handler": {
    page: "use-app-bridge",
    anchor: "example-support-handler",
    title: "Handle the support button",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-support-handler/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-environment": {
    page: "use-app-bridge",
    anchor: "example-environment",
    title: "Adapt to Shopify Mobile",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-environment/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-scanner": {
    page: "use-app-bridge",
    anchor: "example-scanner",
    title: "Scan a barcode",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-scanner/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-sidekick": {
    page: "use-app-bridge",
    anchor: "example-sidekick",
    title: "Ask Sidekick about your data",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-sidekick/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-app-extensions": {
    page: "use-app-bridge",
    anchor: "example-app-extensions",
    title: "Check that a theme app embed is on",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-app-extensions/DocsExample.vue"),
    },
  },
  "use-app-bridge/example-web-vitals": {
    page: "use-app-bridge",
    anchor: "example-web-vitals",
    title: "Send Web Vitals to your monitoring",
    files: {
      "DocsExample.vue": () => import("./use-app-bridge/example-web-vitals/DocsExample.vue"),
    },
  },
} as const

/** Docs examples that are prose only: nothing to run. */
export const examplesWithoutCode = [
  "save-bar/example-save-bar-in-app-window",
] as const
