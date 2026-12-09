import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect, Plugin } from 'vite'

// A stand-in for the backend that the docs examples call with `fetch('/api/...')`. The
// harness has no backend and calls no Admin API, so every `/api/*` answer below is made up
// and kept in memory: it lets an example get past its request, and proves nothing about a
// real backend. What the examples do around the request (modals, save bar, toasts) is the
// part the suite observes in the admin.
//
// For the suite (tests/examples.ts):
//   POST /api/__e2e/reset   back to the initial data, empties the log
//   POST /api/__e2e/state   merges the JSON body into the data (`failNext`, `delayMs`, ...)
//   GET  /api/__e2e/log     the requests received since the last reset
// The log records whether a request carried an `Authorization: Bearer` header, never the
// token itself.

interface Product {
  id: string
  title: string
  description: string
  status: 'ACTIVE' | 'DRAFT'
}

interface LogEntry {
  method: string
  path: string
  body: unknown
  bearer: boolean
  status: number
}

function initialState() {
  return {
    products: [
      { id: 'gid://shopify/Product/1', title: 'Wool sweater', description: 'Warm.', status: 'DRAFT' },
      { id: 'gid://shopify/Product/2', title: 'Linen shirt', description: 'Light.', status: 'ACTIVE' },
    ] as Product[],
    orders: [{ id: 'gid://shopify/Order/1001', name: '#1001' }],
    settings: { title: 'Mock widget', enabled: true },
    shippingSettings: { freeShippingOver: '75', handlingDays: '3' },
    profile: { storeName: 'Mock store', description: 'From the mock API' },
    report: { orders: 12, revenue: '$340.00' },
    templates: 0,
    /** How many of the next requests fail with a 500. */
    failNext: 0,
    /** Milliseconds every answer waits, so that loading states can be seen. */
    delayMs: 0,
  }
}

type State = ReturnType<typeof initialState>
type Answer = { status?: number; json?: unknown }
type Handler = (context: { state: State; params: string[]; body: unknown }) => Answer

const ok: Answer = { status: 204 }
const notFound: Answer = { status: 404, json: { error: 'not found' } }

/** `[method, path pattern, handler]`; path segments are matched before decoding. */
const routes: [string, RegExp, Handler][] = [
  ['GET', /^\/api\/products$/, ({ state }) => ({ json: state.products.map(({ id, title }) => ({ id, title })) })],
  ['GET', /^\/api\/products\/count$/, ({ state }) => ({ json: { count: state.products.length } })],
  ['POST', /^\/api\/products\/publish$/, () => ok],
  [
    'GET',
    /^\/api\/products\/([^/]+)$/,
    ({ state, params }) => {
      const product = state.products.find((p) => p.id === params[0])
      return product ? { json: product } : notFound
    },
  ],
  [
    'PUT',
    /^\/api\/products\/([^/]+)$/,
    ({ state, params, body }) => {
      const product = state.products.find((p) => p.id === params[0])
      if (!product) return notFound
      Object.assign(product, body)
      return ok
    },
  ],
  [
    'DELETE',
    /^\/api\/products\/([^/]+)$/,
    ({ state, params }) => {
      if (!state.products.some((p) => p.id === params[0])) return notFound
      state.products = state.products.filter((p) => p.id !== params[0])
      return ok
    },
  ],
  [
    'PUT',
    /^\/api\/products\/([^/]+)\/description$/,
    ({ state, params, body }) => {
      const product = state.products.find((p) => p.id === params[0])
      if (!product) return notFound
      product.description = String((body as { html?: unknown } | null)?.html ?? '')
      return ok
    },
  ],
  ['POST', /^\/api\/products\/([^/]+)\/duplicate$/, () => ok],
  ['GET', /^\/api\/orders$/, ({ state }) => ({ json: state.orders })],
  ['PUT', /^\/api\/orders\/([^/]+)\/note$/, () => ok],
  ['POST', /^\/api\/orders\/([^/]+)\/(archive|unarchive)$/, () => ok],
  ['GET', /^\/api\/settings$/, ({ state }) => ({ json: state.settings })],
  ['PUT', /^\/api\/settings$/, ({ state, body }) => ((state.settings = body as State['settings']), ok)],
  ['GET', /^\/api\/shipping-settings$/, ({ state }) => ({ json: state.shippingSettings })],
  [
    'PUT',
    /^\/api\/shipping-settings$/,
    ({ state, body }) => ((state.shippingSettings = body as State['shippingSettings']), ok),
  ],
  ['GET', /^\/api\/profile$/, ({ state }) => ({ json: state.profile })],
  ['PUT', /^\/api\/profile$/, ({ state, body }) => ((state.profile = body as State['profile']), ok)],
  ['PUT', /^\/api\/featured-product$/, () => ok],
  ['POST', /^\/api\/templates$/, ({ state }) => ({ json: { id: `mock-template-${++state.templates}` } })],
  ['GET', /^\/api\/reports\/today$/, ({ state }) => ({ json: state.report })],
  ['POST', /^\/api\/web-vitals$/, () => ok],
]

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const text = Buffer.concat(chunks).toString('utf8')
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

function send(res: ServerResponse, { status, json }: Answer): number {
  const code = status ?? 200
  res.statusCode = code
  res.setHeader('Cache-Control', 'no-store')
  if (json === undefined) {
    res.end()
  } else {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(json))
  }
  return code
}

function middleware(): Connect.NextHandleFunction {
  let state = initialState()
  let log: LogEntry[] = []

  return (req, res, next) => {
    const path = (req.url ?? '').split('?')[0] ?? ''
    if (!path.startsWith('/api/')) return next()
    const method = req.method ?? 'GET'

    const answerRequest = async (): Promise<void> => {
      const body = await readBody(req).catch(() => null)
      if (path === '/api/__e2e/reset') {
        state = initialState()
        log = []
        send(res, ok)
        return
      }
      if (path === '/api/__e2e/state') {
        Object.assign(state, body)
        send(res, ok)
        return
      }
      if (path === '/api/__e2e/log') {
        send(res, { json: log })
        return
      }

      if (state.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, state.delayMs))
      let answer: Answer = { status: 404, json: { error: `the mock API has no ${method} ${path}` } }
      if (state.failNext > 0) {
        state.failNext--
        answer = { status: 500, json: { error: 'failNext' } }
      } else {
        for (const [routeMethod, pattern, handler] of routes) {
          const match = routeMethod === method ? pattern.exec(path) : null
          if (!match) continue
          answer = handler({ state, params: match.slice(1).map(decodeURIComponent), body })
          break
        }
      }
      const status = send(res, answer)
      log.push({
        method,
        path,
        body,
        bearer: /^Bearer \S+/.test(req.headers.authorization ?? ''),
        status,
      })
    }
    void answerRequest()
  }
}

/** Serves the mock `/api/*` from the Vite dev and preview servers. */
export function mockApi(): Plugin {
  return {
    name: 'e2e-mock-api',
    configureServer(server) {
      server.middlewares.use(middleware())
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware())
    },
  }
}
