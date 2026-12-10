import { configDefaults, defineProject } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import { browserCommands } from '../../tests/ui/browser-commands.mts'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { vueSfc } from './test/server/vueSfc.mts'

const DIR = dirname(fileURLToPath(import.meta.url))

const environment = process.env.VITEST_ENV
const supportedBrowsers = ['chromium', 'webkit', 'firefox'] as const

type Browser = (typeof supportedBrowsers)[number]

// Mirrors the browser setup in the repo's scripts/ui/vitest.shared.mts.
function getBrowserConfig() {
  if (!environment) {
    return undefined
  }
  const browsers: readonly Browser[] | undefined =
    environment === 'all-browsers'
      ? supportedBrowsers
      : (supportedBrowsers as readonly string[]).includes(environment)
        ? [environment as Browser]
        : undefined
  if (!browsers) {
    return undefined
  }
  return {
    enabled: true,
    provider: playwright({ contextOptions: { timezoneId: 'UTC' } }),
    screenshotFailures: false,
    headless: true,
    instances: browsers.map((browser) => ({ browser })),
    commands: browserCommands,
  }
}

export default defineProject({
  // `scripts/ui/test-all.ts` gives each Vitest process its own optimizer cache, so parallel runs cannot share one.
  cacheDir: process.env.BASE_UI_VITE_CACHE_DIR,
  // The showcase examples (`test/server-rendering.test.ts`) are single-file components that import
  // the parts by their package subpaths.
  plugins: [vueSfc()],
  // Vue's esm-bundler build warns once, when it first hydrates, that these flags are not defined.
  define: {
    __VUE_OPTIONS_API__: 'true',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
  },
  resolve: {
    alias: [{ find: /^@hamur\/ui-vue\/(.*)$/, replacement: resolve(DIR, 'src/$1/index.ts') }],
    dedupe: ['vue'],
  },
  test: {
    name: 'vue',
    environment: 'jsdom',
    include: ['test/**/*.test.ts'],
    // A `*.node.test.ts` file runs on a server, with no DOM; a browser run has one. A
    // `*.jsdom.test.ts` file forces V8 collections from Node (`node:v8`), which a browser lacks. The
    // primitive renderer's tests render on the server with Node's module loader.
    exclude: [
      ...configDefaults.exclude,
      ...(environment
        ? ['test/**/*.node.test.ts', 'test/**/*.jsdom.test.ts', 'test/primitive*.test.ts']
        : []),
    ],
    globals: true,
    setupFiles: ['test/setup.ts'],
    browser: getBrowserConfig(),
    // One jsdom per worker instead of one per test file: about half the CPU of a jsdom run.
    pool: getBrowserConfig() ? undefined : 'vmThreads',
  },
})
