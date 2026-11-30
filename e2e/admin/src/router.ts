import { createRouter, createWebHistory } from 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    /** Rendered inside a src modal or an app window: no NavMenu. */
    bare?: boolean
  }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: () => import('./pages/HomePage.vue') },
    { path: '/modal', component: () => import('./pages/ModalPage.vue') },
    {
      path: '/modal-src-content',
      component: () => import('./pages/ModalSrcContent.vue'),
      meta: { bare: true },
    },
    { path: '/save-bar', component: () => import('./pages/SaveBarPage.vue') },
    { path: '/title-bar', component: () => import('./pages/TitleBarPage.vue') },
    { path: '/nav-menu', component: () => import('./pages/NavMenuPage.vue') },
    { path: '/app-window', component: () => import('./pages/AppWindowPage.vue') },
    {
      path: '/app-window-content',
      component: () => import('./pages/AppWindowContent.vue'),
      meta: { bare: true },
    },
    { path: '/app-bridge', component: () => import('./pages/AppBridgePage.vue') },
    { path: '/css', component: () => import('./pages/CssPage.vue') },
  ],
})
