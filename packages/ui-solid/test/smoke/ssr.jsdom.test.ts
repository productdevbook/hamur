import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import solid from '@solidjs/vite-plugin'
import { flush } from 'solid-js'
import { isServer } from '@solidjs/web'
import { hydrateApp } from '../fixtures/hydrate/client'

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

interface Rendered {
  isServer: boolean
  ids: string[]
  script: string
  html: string
}

let server: ViteDevServer

beforeAll(async () => {
  // The server graph: Vite's SSR environment, which resolves the `node` condition.
  server = await createServer({
    configFile: false,
    root: PACKAGE,
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    plugins: [solid({ ssr: true, include: ['**/test/fixtures/hydrate/**'] })],
  })
})

afterAll(async () => {
  await server.close()
})

async function renderOnServer() {
  const module = await server.ssrLoadModule('/test/fixtures/hydrate/server.tsx')
  return (module.renderApp as () => Rendered)()
}

// jsdom does not run inline scripts, so the page script runs here as a sloppy-mode function.
function installHydrationScript(script: string) {
  // oxlint-disable-next-line no-underscore-dangle
  delete (globalThis as { _$HY?: unknown })._$HY
  new Function(/<script>([\s\S]*)<\/script>/.exec(script)![1])()
}

describe('server rendering and hydration', () => {
  it('runs renderToString (node condition) and hydrate (browser condition) in one run', async () => {
    expect(isServer).toBe(false)
    const rendered = await renderOnServer()
    expect(rendered.isServer).toBe(true)

    // The page's hydration script sets `_$HY`, which the client reads while it adopts the markup.
    installHydrationScript(rendered.script)
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = rendered.html
    const button = container.querySelector('button')!

    const hydrated = hydrateApp(container)
    flush()
    expect(hydrated.isServer).toBe(false)
    // The client adopted the server's nodes instead of replacing them.
    expect(container.querySelector('button')).toBe(button)
    button.click()
    flush()
    expect(button.textContent).toBe('1')
    hydrated.dispose()
    container.remove()
  })

  it('creates the same createUniqueId values on the server and in hydrate', async () => {
    const rendered = await renderOnServer()
    installHydrationScript(rendered.script)
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = rendered.html

    const hydrated = hydrateApp(container)
    flush()
    expect(rendered.ids).toHaveLength(3)
    expect(new Set(rendered.ids).size).toBe(3)
    expect(hydrated.ids).toEqual(rendered.ids)
    expect([...container.querySelectorAll('[id]')].map((el) => el.id)).toEqual(rendered.ids)
    hydrated.dispose()
    container.remove()
  })
})
