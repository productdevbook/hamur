import { afterAll, describe, expect, it, vi } from 'vitest'
import { flush } from 'solid-js'
import { hydrate } from '@solidjs/web'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import solid from '@solidjs/vite-plugin'
import { App } from './fixtures/hydrate/idioms/App'

const HERE = dirname(fileURLToPath(import.meta.url))

const read = (container: HTMLElement) => {
  const span = container.querySelector('span')!
  return {
    direction: span.getAttribute('data-direction'),
    nonce: span.getAttribute('data-nonce'),
    disabled: span.getAttribute('data-disabled'),
  }
}

let server: ViteDevServer | undefined
afterAll(async () => {
  await server?.close()
})

describe('DirectionProvider and CSPProvider idioms on the server', () => {
  it('serves the markup on the server and hydrates it without a warning', async () => {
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
          include: ['**/test/fixtures/hydrate/idioms/**', '**/packages/ui-solid/src/**/*.tsx'],
        }),
      ],
    })
    const { renderApp } = (await server.ssrLoadModule(
      '/test/fixtures/hydrate/idioms/server.tsx',
    )) as {
      renderApp: () => { html: string; script: string }
    }
    const { html, script } = renderApp()
    const holder = document.createElement('div')
    holder.innerHTML = html
    expect(read(holder)).toEqual({ direction: 'rtl', nonce: 'abc', disabled: 'true' })

    // oxlint-disable-next-line no-underscore-dangle
    delete (globalThis as { _$HY?: unknown })._$HY
    new Function(/<script[^>]*>([\s\S]*)<\/script>/.exec(script)![1])()
    document.body.append(holder)
    const node = holder.querySelector('span')
    const errors = vi.spyOn(console, 'error')
    const warnings = vi.spyOn(console, 'warn')
    const dispose = hydrate(() => App() as never, holder)
    flush()
    expect(holder.querySelector('span')).toBe(node)
    expect(read(holder)).toEqual({ direction: 'rtl', nonce: 'abc', disabled: 'true' })
    expect(errors).not.toHaveBeenCalled()
    expect(warnings).not.toHaveBeenCalled()
    dispose()
    holder.remove()
  }, 30000)
})
