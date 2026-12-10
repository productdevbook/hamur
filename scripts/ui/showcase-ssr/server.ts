/**
 * A Vite server that renders one showcase example per page on the server and hydrates it in the
 * browser, for `bun scripts/ui/showcase-check.ts --ssr` (which starts and stops it).
 *   node scripts/ui/showcase-ssr/server.ts [--port 5297]   (a free port when not given)
 *   GET /?framework=vue&component=Dialog
 * The page carries `x-ssr-messages` (JSON) with what the server logged while it rendered.
 * It prints `ready <url>` once it listens.
 */
import { createServer as createHttpServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const DIR = dirname(fileURLToPath(import.meta.url))
const i = process.argv.indexOf('--port')
// Port 0 takes a free one.
const port = i === -1 ? 0 : Number(process.argv[i + 1])

const vite = await createServer({
  configFile: resolve(DIR, 'vite.config.ts'),
  // No HMR and no WebSocket server: each page is loaded once.
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'warn',
})

/**
 * What a module may import from the Vite client without HMR: Solid's development build has a
 * dynamic `import()` that Vite rewrites with the client's `injectQuery`. The real client would also
 * open the WebSocket this server does not serve, and log an error when it fails.
 */
const viteClientStub = `
export function injectQuery(url, query) {
  if (url[0] !== '.' && url[0] !== '/') return url
  const pathname = url.replace(/[?#].*$/, '')
  const { search, hash } = new URL(url, 'http://vite.dev')
  return pathname + '?' + query + (search ? '&' + search.slice(1) : '') + (hash || '')
}
const styles = new Map()
export function updateStyle(id, content) {
  let style = styles.get(id)
  if (!style) {
    style = document.createElement('style')
    style.setAttribute('data-vite-dev-id', id)
    document.head.appendChild(style)
    styles.set(id, style)
  }
  style.textContent = content
}
export function removeStyle(id) {
  styles.get(id)?.remove()
  styles.delete(id)
}
export function createHotContext() {
  const noop = () => {}
  return { data: {}, accept: noop, acceptExports: noop, dispose: noop, prune: noop, decline: noop, invalidate: noop, on: noop, off: noop, send: noop }
}
export class ErrorOverlay {}
`

const http = createHttpServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  if (url.pathname === '/@vite/client') {
    response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' })
    response.end(viteClientStub)
    return
  }
  if (url.pathname !== '/' || !url.searchParams.has('framework')) {
    vite.middlewares(request, response)
    return
  }
  const framework = url.searchParams.get('framework')!
  const component = url.searchParams.get('component') ?? ''
  ;(async () => {
    const { render } = await vite.ssrLoadModule(resolve(DIR, 'render.ts'))
    const { html, messages } = await render(framework, component)
    // Without a WebSocket server the Vite client has nothing to connect to; the page keeps only
    // the part of it that sets the `define` values (the Vue feature flags).
    const page = (await vite.transformIndexHtml(url.pathname + url.search, html)).replace(
      '<script type="module" src="/@vite/client"></script>',
      '<script type="module" src="/@vite/env"></script>',
    )
    response.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'x-ssr-messages': encodeURIComponent(JSON.stringify(messages)),
    })
    response.end(page)
  })().catch((error: Error) => {
    vite.ssrFixStacktrace(error)
    response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
    response.end(`server render failed: ${error.stack ?? error}`)
  })
})

http.listen(port, '127.0.0.1', () => {
  const address = http.address()
  console.log(`ready http://127.0.0.1:${typeof address === 'object' ? address?.port : port}`)
})

const close = () => {
  http.close()
  void vite.close().then(() => process.exit(0))
}
process.on('SIGTERM', close)
process.on('SIGINT', close)
// Started by the check: stop when its stdin closes, which happens when the check exits.
if (process.argv.includes('--exit-with-parent')) {
  process.stdin.on('end', close).resume()
}
