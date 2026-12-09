import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type HmrOptions } from 'vite'
import vue from '@vitejs/plugin-vue'
import { mockApi } from './mock-api.ts'

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const fromRepo = (path: string): string => fileURLToPath(new URL(`../../${path}`, import.meta.url))

// `shopify app dev` passes the client ID as SHOPIFY_API_KEY
// (https://shopify.dev/docs/apps/build/cli-for-apps/app-structure). index.html reads
// VITE_SHOPIFY_API_KEY, so copy it over; a .env file can set it directly instead.
process.env.VITE_SHOPIFY_API_KEY ||= process.env.SHOPIFY_API_KEY ?? ''

// The CLI also passes the port to listen on and the public (tunnel) URL.
const port = Number(process.env.PORT ?? process.env.FRONTEND_PORT ?? 5173)
const publicUrl = process.env.APP_URL ?? process.env.HOST
const publicHost = publicUrl
  ? new URL(/^https?:\/\//.test(publicUrl) ? publicUrl : `https://${publicUrl}`).hostname
  : undefined
const tunnelled = publicHost !== undefined && publicHost !== 'localhost'
// Through a tunnel, the HMR socket must go over the tunnel's TLS port.
const hmr: HmrOptions | boolean = tunnelled
  ? { protocol: 'wss', host: publicHost, clientPort: 443 }
  : true

export default defineConfig({
  plugins: [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => tag.startsWith('s-') || tag.startsWith('ui-'),
        },
      },
    }),
    // The docs examples call `fetch('/api/...')`; the harness has no backend (mock-api.ts).
    mockApi(),
  ],
  resolve: {
    // Test the repository's source, not a published build.
    alias: [
      {
        find: /^polaris-vue-elements\/app-bridge$/,
        replacement: fromRepo('src/lib/app-bridge/index.ts'),
      },
      { find: /^polaris-vue-elements\/tokens\.css$/, replacement: fromRepo('tokens/tokens.css') },
      { find: /^polaris-vue-elements$/, replacement: fromRepo('src/lib/index.ts') },
    ],
    // src/lib imports `vue` from the repository's node_modules; use one copy.
    dedupe: ['vue'],
  },
  server: {
    port,
    strictPort: true,
    allowedHosts: publicHost ? [publicHost] : [],
    hmr,
    fs: { allow: [repoRoot] },
  },
  preview: {
    port,
    strictPort: true,
    allowedHosts: publicHost ? [publicHost] : [],
  },
})
