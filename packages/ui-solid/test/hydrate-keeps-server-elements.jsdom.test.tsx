import { afterAll, describe, expect, it, vi } from 'vitest'
import { flush } from 'solid-js'
import { hydrate } from '@solidjs/web'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import solid from '@solidjs/vite-plugin'
import { App as TriggerText } from './fixtures/hydrate/keeps/trigger-text/App'
import { App as Splitter } from './fixtures/hydrate/keeps/splitter/App'

const HERE = dirname(fileURLToPath(import.meta.url))

let server: ViteDevServer | undefined
afterAll(async () => {
  await server?.close()
})

const cases = [
  ['a trigger that resolves its children for its name', 'trigger-text', TriggerText],
  ['panels that register with their root', 'splitter', Splitter],
] as const

describe('hydrating server markup keeps the elements the server rendered', () => {
  it.each(cases)(
    '%s',
    async (_, name, App) => {
      server ??= await createServer({
        configFile: false,
        root: resolve(HERE, '..'),
        appType: 'custom',
        logLevel: 'error',
        server: { middlewareMode: true, hmr: false, ws: false },
        optimizeDeps: { noDiscovery: true },
        plugins: [
          solid({
            ssr: true,
            include: ['**/test/fixtures/hydrate/keeps/**', '**/packages/ui-solid/src/**/*.tsx'],
          }),
        ],
      })
      const { renderApp } = (await server.ssrLoadModule(
        `/test/fixtures/hydrate/keeps/${name}/server.tsx`,
      )) as { renderApp: () => { html: string; script: string } }
      const { html, script } = renderApp()
      const holder = document.createElement('div')
      holder.innerHTML = html
      const served = [...holder.querySelectorAll('*')]
      expect(served.length).toBeGreaterThan(2)

      // oxlint-disable-next-line no-underscore-dangle
      delete (globalThis as { _$HY?: unknown })._$HY
      new Function(/<script[^>]*>([\s\S]*)<\/script>/.exec(script)![1])()
      document.body.append(holder)
      const errors = vi.spyOn(console, 'error')
      const dispose = hydrate(() => App() as never, holder)
      flush()
      await new Promise((done) => setTimeout(done, 20))
      flush()
      const kept = [...holder.querySelectorAll('*')]
      served.forEach((element, index) => expect(kept[index]).toBe(element))
      expect(errors).not.toHaveBeenCalled()
      dispose()
      holder.remove()
    },
    30000,
  )
})
