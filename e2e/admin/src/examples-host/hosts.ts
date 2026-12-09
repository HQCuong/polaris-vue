import type { Component } from 'vue'
import type { Router, RouteRecordRaw } from 'vue-router'
import { examples } from '../examples'

// How each docs example (src/examples/, generated from docs/app-bridge/*.md) is put on
// screen. The example code itself is never edited here: a host only gives it what its
// surroundings would give it in an app (a route, props, the routes it links to).

export type ExampleId = keyof typeof examples

/** Query parameter of the admin URL that selects a `root` or `setup` example (main.ts). */
export const EXAMPLE_PARAM = 'e2e-example'

/** The route of an example's page in the harness app. */
export const examplePath = (id: ExampleId): string => `/examples/${id}`

declare global {
  interface Window {
    /** Events that examples emitted to their host, for the Playwright suite. */
    e2eExampleEvents?: { name: string; payload: unknown }[]
  }
}

function record(name: string) {
  return (payload: unknown): void => {
    ;(window.e2eExampleEvents ??= []).push({ name, payload })
  }
}

interface Host {
  /** Routes for the harness router: the example's page, and routes the example needs. */
  routes?: RouteRecordRaw[]
  /**
   * The example is a whole app (an App.vue and its router): with ?e2e-example=<id> it
   * replaces the harness app.
   */
  root?: () => Promise<{ component: Component; router: Router }>
  /** The example configures the router: with ?e2e-example=<id> it runs at startup. */
  setup?: (router: Router) => Promise<void>
}

const stub = () => import('./StubPage.vue')
const PRODUCT = 'gid://shopify/Product/1'
const ORDER = 'gid://shopify/Order/1001'

/** One entry per example: adding an example to the docs without a host is a type error. */
const hosts: { [Id in ExampleId]: Host } = {
  'modal/example-confirm-delete': {
    routes: [
      {
        path: examplePath('modal/example-confirm-delete'),
        component: examples['modal/example-confirm-delete'].files['DocsExample.vue'],
      },
    ],
  },
  'modal/example-form-modal': {
    routes: [
      {
        path: examplePath('modal/example-form-modal'),
        component: examples['modal/example-form-modal'].files['DocsExample.vue'],
        props: { orderId: ORDER },
      },
    ],
  },
  'modal/example-src-modal': {
    routes: [
      {
        path: examplePath('modal/example-src-modal'),
        component: examples['modal/example-src-modal'].files['ProductDescription.vue'],
        props: { productId: PRODUCT, description: '<p>Warm.</p>', onSaved: record('saved') },
      },
      {
        // The path the example's Modal loads.
        path: '/modals/description-editor',
        component: examples['modal/example-src-modal'].files['DescriptionEditor.vue'],
        meta: { bare: true },
      },
    ],
  },
  'modal/example-modal-by-id': {
    routes: [
      {
        path: examplePath('modal/example-modal-by-id'),
        component: () => import('./ModalByIdHost.vue'),
      },
    ],
  },
  'modal/example-show-hide-events': {
    routes: [
      {
        path: examplePath('modal/example-show-hide-events'),
        component: examples['modal/example-show-hide-events'].files['DocsExample.vue'],
      },
      // The docs do not show the route that the modal loads.
      { path: '/modals/import-products', component: stub, meta: { bare: true } },
    ],
  },
  'save-bar/example-settings-form': {
    routes: [
      {
        path: examplePath('save-bar/example-settings-form'),
        component: examples['save-bar/example-settings-form'].files['DocsExample.vue'],
      },
    ],
  },
  'save-bar/example-use-dirty-form': {
    routes: [
      {
        path: examplePath('save-bar/example-use-dirty-form'),
        component: examples['save-bar/example-use-dirty-form'].files['ShippingSettings.vue'],
      },
    ],
  },
  'save-bar/example-leave-confirmation': {
    routes: [
      {
        path: examplePath('save-bar/example-leave-confirmation'),
        component: examples['save-bar/example-leave-confirmation'].files['DocsExample.vue'],
        props: { productId: PRODUCT },
      },
      // Where the example goes after deleting the product; not shown in the docs.
      { path: '/products', component: stub },
    ],
  },
  'save-bar/example-data-save-bar': {
    routes: [
      {
        path: examplePath('save-bar/example-data-save-bar'),
        component: examples['save-bar/example-data-save-bar'].files['DocsExample.vue'],
      },
    ],
  },
  'save-bar/example-code-set-values': {
    routes: [
      {
        path: examplePath('save-bar/example-code-set-values'),
        component: examples['save-bar/example-code-set-values'].files['DocsExample.vue'],
      },
    ],
  },
  'title-bar/example-title-bar-in-modal': {
    routes: [
      {
        path: examplePath('title-bar/example-title-bar-in-modal'),
        component: examples['title-bar/example-title-bar-in-modal'].files['DocsExample.vue'],
        props: { selectedIds: [PRODUCT, 'gid://shopify/Product/2'] },
      },
    ],
  },
  'title-bar/example-page-title-bar': {
    routes: [
      {
        path: examplePath('title-bar/example-page-title-bar'),
        component: examples['title-bar/example-page-title-bar'].files['DocsExample.vue'],
        props: { productId: PRODUCT },
      },
    ],
  },
  'app-window/example-window-editor': {
    routes: [
      {
        path: examplePath('app-window/example-window-editor'),
        component: examples['app-window/example-window-editor'].files['ProductList.vue'],
      },
      {
        // The path the example's AppWindow loads.
        path: '/products/:id/editor',
        component: examples['app-window/example-window-editor'].files['ProductEditor.vue'],
        meta: { bare: true },
      },
    ],
  },
  'app-window/example-window-bulk-edit': {
    routes: [
      {
        path: examplePath('app-window/example-window-bulk-edit'),
        component: examples['app-window/example-window-bulk-edit'].files['DocsExample.vue'],
      },
      // The docs do not show the route that the window loads.
      { path: '/bulk-edit', component: stub, meta: { bare: true } },
    ],
  },
  'nav-menu/example-app-nav-routes': {
    root: async () => ({
      component: (await examples['nav-menu/example-app-nav-routes'].files['App.vue']()).default,
      router: (await examples['nav-menu/example-app-nav-routes'].files['router.ts']()).router,
    }),
  },
  'nav-menu/example-nav-menu-routes': {
    root: async () => ({
      component: (await examples['nav-menu/example-nav-menu-routes'].files['DocsExample.vue']())
        .default,
      // "This uses the router.ts of the previous example."
      router: (await examples['nav-menu/example-app-nav-routes'].files['router.ts']()).router,
    }),
  },
  'nav-menu/example-admin-links': {
    routes: [
      {
        path: examplePath('nav-menu/example-admin-links'),
        component: examples['nav-menu/example-admin-links'].files['DocsExample.vue'],
        props: { productGid: 'gid://shopify/Product/123' },
      },
    ],
  },
  'nav-menu/example-navigate-from-code': {
    routes: [
      {
        path: examplePath('nav-menu/example-navigate-from-code'),
        component: examples['nav-menu/example-navigate-from-code'].files['DocsExample.vue'],
      },
      // Where the example goes after creating the template; not shown in the docs.
      { path: '/app/templates/:id', component: stub },
    ],
  },
  'use-app-bridge/example-resource-picker': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-resource-picker'),
        component: examples['use-app-bridge/example-resource-picker'].files['DocsExample.vue'],
      },
    ],
  },
  'use-app-bridge/example-picker': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-picker'),
        component: examples['use-app-bridge/example-picker'].files['DocsExample.vue'],
        props: {
          templates: [
            { id: 't1', name: 'Welcome', author: 'Ana', timesUsed: 12, draft: false },
            { id: 't2', name: 'Back in stock', author: 'Ben', timesUsed: 3, draft: true },
            { id: 't3', name: 'Win-back', author: 'Chi', timesUsed: 0, draft: false },
          ],
        },
      },
    ],
  },
  'use-app-bridge/example-toast': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-toast'),
        component: examples['use-app-bridge/example-toast'].files['DocsExample.vue'],
        props: { orderId: ORDER },
      },
    ],
  },
  'use-app-bridge/example-loading': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-loading'),
        component: examples['use-app-bridge/example-loading'].files['DocsExample.vue'],
      },
    ],
  },
  'use-app-bridge/example-loading-route-change': {
    setup: async (router) => {
      const { showLoadingDuringNavigation } =
        await examples['use-app-bridge/example-loading-route-change'].files['example.ts']()
      showLoadingDuringNavigation(router)
    },
    routes: [
      { path: examplePath('use-app-bridge/example-loading-route-change'), component: stub },
      {
        // A lazy-loaded page that takes a while, so the indicator has time to show.
        path: `${examplePath('use-app-bridge/example-loading-route-change')}/slow`,
        component: () => new Promise((resolve) => setTimeout(resolve, 3000)).then(stub),
      },
    ],
  },
  'use-app-bridge/example-authenticated-fetch': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-authenticated-fetch'),
        component: examples['use-app-bridge/example-authenticated-fetch'].files['DocsExample.vue'],
      },
    ],
  },
  'use-app-bridge/example-config': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-config'),
        component: examples['use-app-bridge/example-config'].files['DocsExample.vue'],
        props: { amount: 1234.5, currency: 'USD' },
      },
    ],
  },
  'use-app-bridge/example-admin-action': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-admin-action'),
        component: examples['use-app-bridge/example-admin-action'].files['DuplicateProduct.vue'],
        props: { productId: PRODUCT },
      },
    ],
  },
  'use-app-bridge/example-optional-scopes': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-optional-scopes'),
        component: examples['use-app-bridge/example-optional-scopes'].files['DocsExample.vue'],
      },
    ],
  },
  'use-app-bridge/example-intents': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-intents'),
        component: examples['use-app-bridge/example-intents'].files['DocsExample.vue'],
        props: { productGid: PRODUCT },
      },
    ],
  },
  'use-app-bridge/example-review-request': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-review-request'),
        component: () => import('./ReviewRequestHost.vue'),
      },
    ],
  },
  'use-app-bridge/example-support-handler': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-support-handler'),
        component: examples['use-app-bridge/example-support-handler'].files['DocsExample.vue'],
      },
      // Where the example's support handler goes; not shown in the docs.
      { path: '/app/help', component: stub },
    ],
  },
  'use-app-bridge/example-environment': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-environment'),
        component: examples['use-app-bridge/example-environment'].files['DocsExample.vue'],
      },
    ],
  },
  'use-app-bridge/example-scanner': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-scanner'),
        component: examples['use-app-bridge/example-scanner'].files['DocsExample.vue'],
      },
    ],
  },
  'use-app-bridge/example-sidekick': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-sidekick'),
        component: examples['use-app-bridge/example-sidekick'].files['DocsExample.vue'],
        props: { reportSummary: 'Orders up 12%, revenue up 8%.' },
      },
    ],
  },
  'use-app-bridge/example-app-extensions': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-app-extensions'),
        component: examples['use-app-bridge/example-app-extensions'].files['DocsExample.vue'],
      },
    ],
  },
  'use-app-bridge/example-web-vitals': {
    routes: [
      {
        path: examplePath('use-app-bridge/example-web-vitals'),
        component: examples['use-app-bridge/example-web-vitals'].files['DocsExample.vue'],
      },
    ],
  },
}

/** Every route the examples add to the harness router. */
export const exampleRoutes: RouteRecordRaw[] = Object.values(hosts).flatMap(
  (host) => host.routes ?? [],
)

/**
 * The example that ?e2e-example=<id> selects, if it has a `root` or a `setup`.
 *
 * Without the parameter, a page load under /app is the s-app-nav example: the admin reloads
 * the app when one of its s-app-nav items is clicked and drops the query string then (seen
 * 2026-12-09), and /app is where that example's router lives. The harness's own routes
 * under /app (stubs) are only ever reached with router.push().
 */
export function selectedHost(search: string, pathname: string): Host | undefined {
  const id = new URLSearchParams(search).get(EXAMPLE_PARAM)
  if (id !== null) return id in hosts ? hosts[id as ExampleId] : undefined
  return /^\/app(\/|$)/.test(pathname) ? hosts['nav-menu/example-app-nav-routes'] : undefined
}

/** For HomePage.vue: the examples that have a page in the harness router. */
export const examplePages = (Object.keys(hosts) as ExampleId[])
  .filter((id) => hosts[id].routes?.[0]?.path === examplePath(id))
  .map((id) => ({ path: examplePath(id), label: `${examples[id].page}: ${examples[id].title}` }))
