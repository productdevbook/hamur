import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import solid from '@solidjs/vite-plugin'
import { afterAll } from 'vitest'
import { flush } from 'solid-js'
import { render } from '@solidjs/web'
import { defineExtendSuite } from '@hamur/ui-behavior-tests/extend'
import { Switch } from '../src/switch'
import { trackedApp } from './extendApp'

let server: ViteDevServer | undefined
afterAll(() => server?.close())

/** Vite's SSR environment, which compiles the package for the server (the `node` condition). */
async function serverModule(): Promise<typeof import('./extendServer')> {
  server ??= await createServer({
    configFile: false,
    root: resolve(dirname(fileURLToPath(import.meta.url)), '..'),
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    plugins: [solid({ ssr: true })],
  })
  return server.ssrLoadModule('/test/extendServer.ts') as never
}

async function settle() {
  for (let round = 0; round < 3; round += 1) {
    flush()
    await Promise.resolve()
  }
}

async function mount(app: () => unknown) {
  const container = document.createElement('div')
  document.body.append(container)
  const dispose = render(app as never, container)
  await settle()
  return {
    container,
    async act(fn: () => void) {
      fn()
      await settle()
    },
    unmount() {
      dispose()
      container.remove()
    },
  }
}

defineExtendSuite('Solid', {
  popover: (onClick) => mount(trackedApp(onClick)),
  popoverServerHtml: async () => (await serverModule()).renderTrackedPopover(),
  switch: () =>
    mount(() => (
      <Switch.Root>
        <Switch.Thumb />
      </Switch.Root>
    )),
})
