// @vitest-environment node
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import solid from '@solidjs/vite-plugin'

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const FIXTURE = resolve(PACKAGE, 'build/resolve')
const IMPORTER = resolve(FIXTURE, 'entry.js')

// BN-195 question 8: does @solidjs/vite-plugin resolve the `solid` export condition?
// A package that ships its sources under `solid` and compiled modules under `browser`, `node` and
// `default`, as the design plans for the adapter.
function writeProbePackage() {
  const directory = resolve(FIXTURE, 'node_modules/solid-probe')
  mkdirSync(directory, { recursive: true })
  writeFileSync(
    resolve(directory, 'package.json'),
    JSON.stringify({
      name: 'solid-probe',
      type: 'module',
      exports: {
        '.': {
          solid: './solid.js',
          browser: './browser.js',
          node: './node.js',
          default: './default.js',
        },
      },
    }),
  )
  for (const file of ['solid', 'browser', 'node', 'default']) {
    writeFileSync(resolve(directory, `${file}.js`), `export const entry = '${file}'\n`)
  }
}

async function resolveWith(plugins: unknown[]) {
  const server: ViteDevServer = await createServer({
    configFile: false,
    root: FIXTURE,
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
    plugins: plugins as never,
  })
  try {
    const client = await server.environments.client.pluginContainer.resolveId(
      'solid-probe',
      IMPORTER,
    )
    const ssr = await server.environments.ssr.pluginContainer.resolveId('solid-probe', IMPORTER)
    return {
      client: client?.id.split('?')[0].split('/').at(-1),
      ssr: ssr?.id.split('?')[0].split('/').at(-1),
    }
  } finally {
    await server.close()
  }
}

beforeAll(() => {
  writeProbePackage()
})

afterAll(() => {
  rmSync(FIXTURE, { recursive: true, force: true })
})

describe('@solidjs/vite-plugin 3.0.0-next.55 with Vite 8.3.5', () => {
  it('resolves the browser condition for the client and the node condition for the server without the plugin', async () => {
    expect(await resolveWith([])).toEqual({ client: 'browser.js', ssr: 'node.js' })
  })

  it('puts the solid condition first in the client and in the server environment', async () => {
    expect(await resolveWith([solid()])).toEqual({ client: 'solid.js', ssr: 'solid.js' })
  })
})
