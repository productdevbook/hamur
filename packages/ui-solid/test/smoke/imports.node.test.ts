// @vitest-environment node
import { readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import solid from '@solidjs/vite-plugin'

const PACKAGE = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SOURCES = resolve(PACKAGE, 'src')

// Every module of the package: the root entry, each part's entry and every file behind them.
const MODULES = [
  '/src/index.ts',
  ...readdirSync(SOURCES, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) =>
      readdirSync(resolve(SOURCES, entry.name))
        .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
        .map((file) => `/src/${entry.name}/${file}`),
    ),
]

const IMPORT_TIMEOUT = 60_000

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
    plugins: [solid({ ssr: true, include: ['**/src/**'] })],
  })
})

afterAll(async () => {
  await server.close()
})

describe('importing the package in Node', () => {
  it('runs without a DOM', () => {
    expect(typeof document).toBe('undefined')
    expect(typeof window).toBe('undefined')
    expect(MODULES.length).toBeGreaterThan(100)
  })

  // The first import transforms the whole package cold: 7 to 12.5 s on a loaded runner against Vitest's 10 s.
  it.each(MODULES.map((path) => ({ path })))(
    'imports $path without throwing',
    async ({ path }) => {
      await expect(server.ssrLoadModule(path)).resolves.toBeDefined()
    },
    IMPORT_TIMEOUT,
  )
})
